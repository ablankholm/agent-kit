"""Short-lived files for a verified private Training Companion run."""
import argparse
import errno
import os
import re
import stat
import sys
import uuid
from contextlib import contextmanager
from pathlib import Path


REGISTRATION = b"training-temp-v1"


def _lock(handle):
    """A crashed worker releases its lock even if its cleanup never runs."""
    if os.name == "nt":
        import msvcrt
        msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
    else:
        import fcntl
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)


def _directory(run):
    directory = Path(run) / "temp"
    if Path(run).is_symlink() or directory.is_symlink():
        raise ValueError("Expected a private run directory")
    return directory


def _remove(path, original):
    # Keep the original inode alive until cleanup, even if a tool replaces path.
    if original.is_symlink():
        raise OSError(f"Invalid identity link: {original.name}")
    replaced = False
    try:
        current = path.lstat()
    except FileNotFoundError:
        pass
    else:
        replaced = not stat.S_ISREG(current.st_mode) or not os.path.samestat(current, original.lstat())
        if not replaced:
            path.unlink(missing_ok=True)
    original.unlink(missing_ok=True)
    return replaced


@contextmanager
def temporary(run, suffix=""):
    """Use a private file with a writer that updates it in place."""
    if not re.fullmatch(r"(?:[.][A-Za-z0-9_-]+)*", suffix):
        raise ValueError("Expected a file extension or an empty string")
    directory = _directory(run)
    directory.mkdir(mode=0o700, exist_ok=True)
    path = directory / (uuid.uuid4().hex + suffix)
    marker = directory / (".owned-" + path.name)
    original = directory / (".original-" + path.name)
    cleaned = False
    try:
        with marker.open("xb") as handle:
            _lock(handle)
            if os.fstat(handle.fileno()).st_size or not marker.exists():
                raise RuntimeError("Registration disappeared before acquisition")
            handle.write(REGISTRATION)
            handle.flush()
            original.touch(mode=0o600, exist_ok=False)
            try:
                os.link(original, path)
            except OSError:
                original.unlink()
                cleaned = True
                raise
            try:
                yield path
            finally:
                replaced = _remove(path, original)
                cleaned = True
                if replaced:
                    raise OSError(f"Temporary file identity changed: {path.name}")
    finally:
        if cleaned:
            marker.unlink(missing_ok=True)


def _recover(marker, name):
    if marker.is_symlink() or not marker.is_file():
        return
    with marker.open("r+b") as handle:
        try:
            _lock(handle)
        except OSError as exc:
            if exc.errno in (errno.EACCES, errno.EAGAIN):
                return
            raise
        data = handle.read(len(REGISTRATION) + 1)
        if not data:
            # Claim an incomplete registration before unlocking and unlinking it.
            # A concurrent creator will see the claim and never start writing.
            handle.write(b"!")
            handle.flush()
        elif data not in (REGISTRATION, b"!"):
            return
        replaced = False
        if data == REGISTRATION:
            replaced = _remove(marker.parent / name, marker.parent / (".original-" + name))
    marker.unlink(missing_ok=True)
    if replaced:
        raise OSError(f"Temporary file identity changed: {name}")


def sweep(*runs):
    """Try all eligible files, then report any unresolved failures."""
    failures = []
    for run in runs:
        try:
            directory = _directory(run)
            if not directory.is_dir():
                continue
            for marker in directory.iterdir():
                match = re.fullmatch(r"[.]owned-([0-9a-f]{32}(?:[.][A-Za-z0-9_-]+)*)", marker.name)
                if match:
                    try:
                        _recover(marker, match.group(1))
                    except FileNotFoundError:
                        if marker.exists():
                            failures.append(f"Missing identity for {marker.name}")
                    except OSError as exc:
                        failures.append(str(exc))
        except (ValueError, OSError) as exc:
            failures.append(str(exc))
    if failures:
        raise OSError("\n".join(failures))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=sweep.__doc__)
    parser.add_argument("run", type=Path, nargs="+")
    try:
        sweep(*parser.parse_args().run)
    except OSError as error:
        sys.exit(str(error))
