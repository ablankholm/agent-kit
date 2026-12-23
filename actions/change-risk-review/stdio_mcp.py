"""Bounded, newline-delimited MCP transport for the pinned local tools."""

import json
import sys

VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")


def respond(server, tools, call, message):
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
                  "serverInfo": {"name": server, "version": "1.0.0"}}
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": tools}
    elif method == "tools/call":
        if params.get("name") not in [t["name"] for t in tools] or params.keys() - {"name", "arguments", "_meta"}:
            return error
        result = call(params["name"], params.get("arguments"))
    else:
        return {"id": request_id, "error": {"code": -32601, "message": "Method not found"}}
    return {"id": request_id, "result": result}


def serve(server, tools, call):
    stream = sys.stdin.buffer
    while line := stream.readline(32769):
        try:
            if len(line) > 32768:
                while line and not line.endswith(b"\n"):
                    line = stream.readline(32769)
                raise ValueError
            response = respond(server, tools, call, json.loads(line.decode("utf-8")))
        except (ValueError, RecursionError):
            response = {"id": None, "error": {"code": -32700, "message": "Parse error"}}
        if response is not None:
            print(json.dumps({"jsonrpc": "2.0", **response}), flush=True)
