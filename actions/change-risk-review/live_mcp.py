"""Configure trusted native HTTP MCP endpoints for a single hosted review."""

import json
import os
import re
import shlex
import sys
from pathlib import Path


GITHUB_TOOLS = ("pull_request_read", "get_file_contents", "get_commit", "search_code")
SOURCEGRAPH_TOOLS = ("keyword_search", "nls_search", "read_file", "list_files", "commit_search", "diff_search")


def names(server, tools):
    return [f"mcp__{server}__{name}" for name in tools]


def settings(directory, url):
    allowed = names("github", GITHUB_TOOLS)
    servers = {"github": {
        "type": "http", "url": "https://api.githubcopilot.com/mcp/",
        "headers": {"Authorization": "Bearer ${REVIEW_GITHUB_MCP_TOKEN}", "X-MCP-Readonly": "true",
                    "X-MCP-Tools": ",".join(GITHUB_TOOLS)},
    }}
    if url:
        if not re.fullmatch(r"https://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}/\.api/mcp/?", url):
            raise ValueError("Set a trusted HTTPS Sourcegraph instance URL ending in /.api/mcp")
        servers["sourcegraph"] = {"type": "http", "url": url, "headers": {
            "Authorization": "Bearer ${REVIEW_SOURCEGRAPH_TOKEN}"}}
        allowed += names("sourcegraph", SOURCEGRAPH_TOOLS)
    command = shlex.join([sys.executable, "-I", str(Path(__file__).resolve()), "guard", *allowed])
    policy = {"hooks": {"PreToolUse": [{"matcher": ".*", "hooks": [
        {"type": "command", "command": command, "timeout": 5}]}]}}
    for name, data in (("mcp.json", {"mcpServers": servers}), ("tool-policy.json", policy)):
        with (directory / name).open("x") as f:
            os.fchmod(f.fileno(), 0o600)
            json.dump(data, f)
    # The pinned base action sets Claude's cwd to this trusted temporary directory.
    return ("--tools= --strict-mcp-config --mcp-config mcp.json --settings tool-policy.json "
            "--setting-sources user --permission-mode dontAsk --max-turns 20 --allowedTools " + ",".join(allowed))


def guard(allowed, event):
    try:
        tool = json.loads(event)["tool_name"]
    except (ValueError, KeyError, TypeError):
        tool = None
    if tool not in allowed:
        print("Tool outside this review's read allowlist.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    if sys.argv[1:] and sys.argv[1] == "guard":
        sys.exit(guard(sys.argv[2:], sys.stdin.read(1_000_001)))
    mode = os.environ["REVIEW_CONTEXT_MODE"]
    if mode == "bundle":
        flags = "--tools= --strict-mcp-config --setting-sources user --permission-mode dontAsk --max-turns 1"
    elif mode == "mcp":
        directory = Path(os.environ["REVIEW_DIRECTORY"]).resolve(strict=True)
        if directory.parent != Path(os.environ["RUNNER_TEMP"]).resolve():
            sys.exit("Invalid runner directory")
        flags = settings(directory, os.environ.get("SOURCEGRAPH_MCP_URL", ""))
    else:
        sys.exit("Invalid review context mode")
    with Path(os.environ["GITHUB_OUTPUT"]).open("a") as output:
        print(f"claude-args={flags}", file=output)
