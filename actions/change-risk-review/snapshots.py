"""Stage read-only text from two exact Git trees outside the agent's working directory."""

import base64
import json
import os
import re
import resource
import shutil
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

MIB = 1024 * 1024
TREE_LIMIT = 128 * MIB
MAX_FILES = 25_000


def limit_files():
    # Also caps on-disk packs during fetch. Run only in the child on a Linux runner.
    resource.setrlimit(resource.RLIMIT_FSIZE, (256 * MIB, 256 * MIB))


def git(repo, *args, data=b"", auth=None):
    env = {"PATH": os.environ["PATH"], "GIT_CONFIG_NOSYSTEM": "1",
           "GIT_CONFIG_GLOBAL": os.devnull, "GIT_TERMINAL_PROMPT": "0"}
    if auth:
        env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.https://github.com/.extraheader",
                   GIT_CONFIG_VALUE_0="Authorization: Basic " + auth)
    with tempfile.TemporaryFile() as output, subprocess.Popen(
        ["git", "-c", "core.hooksPath=/dev/null", "-c", "http.followRedirects=false", *args],
        cwd=repo, env=env, start_new_session=True, preexec_fn=limit_files,
        stdin=subprocess.PIPE, stdout=output, stderr=subprocess.DEVNULL,
    ) as process:
        try:
            process.communicate(data, timeout=60)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            raise
        if process.returncode:
            raise ValueError("Git operation failed")
        output.seek(0)
        return output.read()


def export_tree(repo, sha, root):
    """Export blobs directly. Do not apply checkout filters or install a working Git repo."""
    root.mkdir(mode=0o700)
    files = []
    skipped = size = 0
    for row in git(repo, "ls-tree", "-rlz", sha).split(b"\0"):
        if not row:
            continue
        meta, raw_path = row.split(b"\t", 1)
        mode, kind, oid, length = meta.split()
        if mode not in (b"100644", b"100755") or kind != b"blob" or int(length) > MIB:
            skipped += 1
            continue
        path = raw_path.decode("utf-8")
        if not path.isprintable() or "\\" in path or any(
            part.lower() in ("", ".", "..", ".git") for part in path.split("/")
        ):
            raise ValueError("Unsafe name")
        size += int(length)
        if len(files) >= MAX_FILES or size > TREE_LIMIT:
            raise ValueError("Tree exceeds budget")
        files.append((oid, int(length), root / path))

    batch = git(repo, "cat-file", "--batch", data=b"".join(oid + b"\n" for oid, _, _ in files))
    offset = 0
    for oid, length, path in files:
        header = oid + b" blob " + str(length).encode() + b"\n"
        if not batch.startswith(header, offset):
            raise ValueError("Unexpected Git object")
        offset += len(header)
        blob = batch[offset:offset + length]
        offset += length + 1
        if len(blob) != length or batch[offset - 1:offset] != b"\n":
            raise ValueError("Incomplete Git object")
        if b"\0" in blob or blob.startswith(b"version https://git-lfs.github.com/spec/v1"):
            skipped += 1
            continue
        try:
            blob.decode("utf-8")
        except UnicodeDecodeError:
            skipped += 1
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as f:
            os.fchmod(f.fileno(), 0o400)
            f.write(blob)
    return skipped


def stage(root, scope, env):
    name = env["GITHUB_REPOSITORY"]
    token = env["GH_TOKEN"]
    refs = [scope["base"], scope["head"]]
    if (not re.fullmatch(r"[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+", name)
            or not scope["target"].startswith(name + "#")
            or not all(re.fullmatch("[0-9a-f]{40}", ref) for ref in refs)
            or not token.strip() or env["GITHUB_SERVER_URL"] != "https://github.com"):
        raise ValueError("Unsupported snapshot target")
    root.mkdir(mode=0o700)
    with tempfile.TemporaryDirectory(dir=root) as repo:
        git(repo, "init", "--bare", "--template=")
        auth = base64.b64encode(("x-access-token:" + token).encode()).decode()
        git(repo, "-c", "fetch.fsckObjects=true", "fetch", "--no-tags", "--no-recurse-submodules",
            "--depth=1", f"https://github.com/{name}.git", *refs, auth=auth)
        return sum(export_tree(repo, scope[side], root / side) for side in ("base", "head"))


def prepare(directory, root):
    context_file = directory / "context.json"
    context = json.loads(context_file.read_text())
    try:
        skipped = stage(root, context["reviewed_scope"], os.environ)
    except (ValueError, OSError, subprocess.SubprocessError):
        shutil.rmtree(root, ignore_errors=True)
        context["coverage_gaps"].append("Local source setup failed. Use authorized remote reads for both revisions.")
        print("::warning::Local source unavailable. Continuing with remote tools.")
        ready = False
    else:
        if skipped:
            context["coverage_gaps"].append(
                f"Local snapshots omitted {skipped} entries across both revisions (links, submodules, "
                "binary, LFS or large files). Check relevant omissions through authorized remote tools.")
        ready = True
    context_file.write_text(json.dumps(context))
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print(f"ready={str(ready).lower()}", file=out)


if __name__ == "__main__":
    directory = Path(os.environ["REVIEW_DIRECTORY"]).resolve(strict=True)
    if directory.parent != Path(os.environ["RUNNER_TEMP"]).resolve() or not directory.name.startswith("change-risk-review-"):
        sys.exit("Invalid review directory")
    root = directory.with_name(directory.name + "-source")
    if sys.argv[1:] == ["prepare"] and not root.exists():
        prepare(directory, root)
    elif sys.argv[1:] == ["cleanup"]:
        shutil.rmtree(root)
    else:
        sys.exit("Invalid snapshot operation")
