"""Read-only stdio MCP for two isolated, pinned source snapshots."""

import json
import os
import stat
import sys


VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
MAX_FILE = 1 << 20
MAX_OUTPUT = 16_000


def tool(name, description, required, properties):
    return {
        "name": name,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": {"revision": {"type": "string", "enum": ["base", "head"]}, **properties},
            "required": ["revision", required],
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    }


TOOLS = [
    tool("read_file", "Read up to 200 numbered lines of a snapshot file. Use a repo-relative path "
         "and inclusive line numbers starting at 1.", "path", {
             "path": {"type": "string", "minLength": 1},
             "start_line": {"type": "integer", "minimum": 1},
             "end_line": {"type": "integer", "minimum": 1},
         }),
    tool("search", "Find a case-sensitive literal in snapshot paths and lines. Narrow the query "
         "if results are truncated.", "query", {
             "query": {"type": "string", "minLength": 1, "maxLength": 256},
         }),
]


def sources(root, revision, path=None):
    # Never pass an agent-supplied path to open. Walk from a trusted directory
    # descriptor, pruning to the requested file and refusing links at every level.
    if revision not in ("base", "head"):
        raise ValueError
    fd = os.open(root, os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        if not stat.S_ISDIR(os.stat(revision, dir_fd=fd, follow_symlinks=False).st_mode):
            raise ValueError
        for directory, dirs, files, parent in os.fwalk(revision, dir_fd=fd, follow_symlinks=False):
            prefix = directory[len(revision) + 1:] + "/" if directory != revision else ""
            dirs[:] = sorted(d for d in dirs if d.lower() != ".git"
                             and (path is None or path.startswith(prefix + d + "/")))
            for name in sorted(files):
                relative = prefix + name
                if (path is not None and path != relative) or not relative.isprintable() or name.lower() == ".git":
                    continue
                info = os.stat(name, dir_fd=parent, follow_symlinks=False)
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > MAX_FILE:
                    continue
                raw = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=parent)
                with os.fdopen(raw, "rb") as source:
                    if not os.path.samestat(info, os.fstat(raw)):
                        raise ValueError
                    data = source.read(MAX_FILE + 1)
                if len(data) <= MAX_FILE and b"\0" not in data:
                    try:
                        decoded = data.decode("utf-8")
                    except UnicodeDecodeError:
                        continue
                    yield relative, decoded
    finally:
        os.close(fd)


def read_file(root, revision, path, start_line=1, end_line=None):
    if not isinstance(path, str) or "\\" in path or any(part in ("", ".", "..") for part in path.split("/")):
        raise ValueError
    if type(start_line) is not int or start_line < 1:
        raise ValueError
    if end_line is None:
        end_line = start_line + 199
    if type(end_line) is not int or not start_line <= end_line < start_line + 200:
        raise ValueError
    for _, text in sources(root, revision, path):
        lines = text.removesuffix("\n").split("\n") if text else []
        output = [f"{i}: {lines[i - 1]}" for i in range(start_line, min(end_line, len(lines)) + 1)]
        if end_line < len(lines):
            output.append(f"[More lines available from {end_line + 1}]")
        return "\n".join(output) or "[No lines in range]"
    raise FileNotFoundError


def search(root, revision, query):
    if not isinstance(query, str) or not 1 <= len(query) <= 256 or any(c in query for c in "\r\n\0"):
        raise ValueError
    results = []
    size = 0
    for path, text in sources(root, revision):
        if query in path:
            results.append(path)
            size += len(path) + 1
        if query in text:
            for number, line in enumerate(text.split("\n"), 1):
                if query in line:
                    match = f"{path}:{number}: {line}"
                    results.append(match)
                    size += len(match) + 1
                    if len(results) >= 80 or size >= MAX_OUTPUT:
                        break
        if len(results) >= 80 or size >= MAX_OUTPUT:
            results.append("[Search truncated. Narrow the query.]")
            break
    return "\n".join(results) or "[No matches in available snapshot text]"


def call(root, name, arguments):
    try:
        if not isinstance(arguments, dict) or None in arguments.values():
            raise ValueError
        # Keyword binding rejects missing and unexpected fields.
        text = {"read_file": read_file, "search": search}[name](root, **arguments)
        if len(text) > MAX_OUTPUT:
            text = text[:MAX_OUTPUT] + "\n[Output truncated. Request a narrower range or query.]"
        return {"content": [{"type": "text", "text": text}]}
    except (OSError, ValueError, TypeError, RecursionError):
        reason = ("Invalid arguments or file unavailable in this snapshot. Check the tool schema "
                  "and relative path, or use a permitted remote read.")
        return {"isError": True, "content": [{"type": "text", "text": reason}]}


def respond(root, message):
    if (not isinstance(message, dict) or message.get("jsonrpc") != "2.0"
            or not isinstance(message.get("method"), str)):
        return {"id": None, "error": {"code": -32600, "message": "Invalid request"}}
    if "id" not in message:  # Notifications, including notifications/initialized, have no reply.
        return None
    request_id = message["id"]
    if type(request_id) not in (int, str):
        return {"id": None, "error": {"code": -32600, "message": "Invalid request ID"}}
    method, params = message["method"], message.get("params", {})
    error = {"id": request_id, "error": {"code": -32602, "message": "Invalid parameters"}}
    if not isinstance(params, dict) or (method in ("ping", "tools/list") and params.keys() - {"_meta"}):
        return error
    if method == "initialize":
        version = params.get("protocolVersion")
        result = {"protocolVersion": version if version in VERSIONS else VERSIONS[0],
                  "capabilities": {"tools": {}},
                  "serverInfo": {"name": "local-source", "version": "1.0.0"}}
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": TOOLS}
    elif method == "tools/call":
        if params.get("name") not in ("search", "read_file") or params.keys() - {"name", "arguments", "_meta"}:
            return error
        result = call(root, params["name"], params.get("arguments"))
    else:
        return {"id": request_id, "error": {"code": -32601, "message": "Method not found"}}
    return {"id": request_id, "result": result}


def serve(root, stream):
    while line := stream.readline(32769):
        try:
            if len(line) > 32768:
                while line and not line.endswith(b"\n"):
                    line = stream.readline(32769)
                raise ValueError
            response = respond(root, json.loads(line.decode("utf-8")))
        except (ValueError, RecursionError):
            response = {"id": None, "error": {"code": -32700, "message": "Parse error"}}
        if response is not None:
            print(json.dumps({"jsonrpc": "2.0", **response}), flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 2 or not os.path.isabs(sys.argv[1]):
        sys.exit("Expected an absolute snapshot directory.")
    serve(sys.argv[1], sys.stdin.buffer)
