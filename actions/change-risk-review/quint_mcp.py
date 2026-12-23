"""One source-mapped, bounded simulation per review. No submitted program or shell."""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

FLAGS = {"type": "object", "maxProperties": 8, "additionalProperties": {"type": "boolean"}}
STEP = {"type": "object", "additionalProperties": False, "required": ["when", "set", "source"],
        "properties": {"when": FLAGS, "set": {**FLAGS, "minProperties": 1},
                       "source": {"type": "string", "description": "Head-relative file:line for this transition"}}}
TOOL = {
    "name": "simulate",
    "description": ("Test one material ordering risk. initial declares all flags with short snake_case names. "
                    "Each transition requires all flags in when ({} means always), updates only flags in set, "
                    "and cites the head file:line. forbidden describes the combination that violates the intended "
                    "contract. Model code behavior independently. Never send code, commands, secrets or excerpts."),
    "inputSchema": {"type": "object", "additionalProperties": False,
                    "required": ["initial", "transitions", "forbidden"],
                    "properties": {"initial": {**FLAGS, "minProperties": 1},
                                   "transitions": {"type": "array", "minItems": 1, "maxItems": 12, "items": STEP},
                                   "forbidden": {**FLAGS, "minProperties": 1}}},
    "annotations": {"openWorldHint": False, "destructiveHint": False},
}
COMMAND = ["run", "risk.qnt", "--backend=typescript", "--seed=42", "--max-steps=8", "--max-samples=64",
           "--invariant=safe", "--out-itf=trace.json", "--verbosity=0"]
DETAIL = {
    "counterexample": "A simulated sequence reached the forbidden state. Check whether the implementation permits it.",
    "no_violation": "No sampled sequence reached the forbidden state. This does not prove safety.",
    "evaluation_failed": "The simulation did not return a valid result. The property remains unchecked.",
}


def validate(model):
    if not isinstance(model, dict) or set(model) != {"initial", "transitions", "forbidden"}:
        raise ValueError
    flags = model["initial"]
    if not isinstance(flags, dict) or not 1 <= len(flags) <= 8:
        raise ValueError
    if not all(re.fullmatch("[a-z][a-z0-9_]{0,31}", key) for key in flags):
        raise ValueError

    def subset(values):
        return (isinstance(values, dict) and values.keys() <= flags.keys()
                and all(type(value) is bool for value in values.values()))

    steps = model["transitions"]
    if not subset(flags) or not model["forbidden"] or not subset(model["forbidden"]):
        raise ValueError
    if not isinstance(steps, list) or not 1 <= len(steps) <= 12:
        raise ValueError
    for step in steps:
        if not isinstance(step, dict) or step.keys() != {"when", "set", "source"}:
            raise ValueError
        if not subset(step["when"]) or not step["set"] or not subset(step["set"]):
            raise ValueError
        source = step["source"]
        if (not isinstance(source, str) or not re.fullmatch(r"[\w.][\w./ +@-]{0,199}:[1-9][0-9]{0,7}", source)
                or ".." in source.split("/")):
            raise ValueError


def render(model):
    # Generate every identifier here. No user-supplied string enters the program.
    names = {key: f"f{i}" for i, key in enumerate(model["initial"])}

    def conditions(values):
        return [f"{names[k]} == {str(v).lower()}" for k, v in values.items()]

    def action(guard, updates):
        terms = conditions(guard)
        for key, name in names.items():
            value = str(updates[key]).lower() if key in updates else name
            terms.append(f"{name}' = {value}")
        return "all { " + ", ".join(terms) + " }"

    states = [f"var {name}: bool" for name in names.values()]
    # Stuttering keeps terminal states defined and does not change the safety property.
    choices = [action({}, {})] + [action(t["when"], t["set"]) for t in model["transitions"]]
    return "\n".join(["module risk {", *states, "action init = " + action({}, model["initial"]),
                      "action step = any { " + ", ".join(choices) + " }",
                      "val safe = not(and { " + ", ".join(conditions(model["forbidden"])) + " })", "}"])


def interpret(model, code, trace):
    status = trace["#meta"]["status"]
    if (code, status) not in ((0, "ok"), (1, "violation")) or not 1 <= len(trace["states"]) <= 9:
        raise ValueError
    path = []
    for row in trace["states"]:
        state = {k: row[f"f{i}"] for i, k in enumerate(model["initial"])}
        if any(type(v) is not bool for v in state.values()):
            raise ValueError
        if not path and state != model["initial"]:
            raise ValueError
        if path and state != path[-1] and not any(
            t["when"].items() <= path[-1].items() and {**path[-1], **t["set"]} == state
            for t in model["transitions"]
        ):
            raise ValueError
        path.append(state)
    if any(model["forbidden"].items() <= earlier.items() for earlier in path[:-1]):
        raise ValueError
    violated = model["forbidden"].items() <= path[-1].items()
    if violated != (status == "violation"):
        raise ValueError
    return ("counterexample", path) if violated else ("no_violation", [])


def simulate(cli, model):
    with tempfile.TemporaryDirectory() as work:
        root = Path(work)
        (root / "risk.qnt").write_text(render(model))
        result = subprocess.run([cli, *COMMAND], cwd=root, env={"HOME": work, "PATH": "/usr/bin:/bin"},
                                timeout=15, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL)
        return interpret(model, result.returncode, json.loads((root / "trace.json").read_text()))


def response(message, error=False):
    return {"isError": error, "content": [{"type": "text", "text": message}]}


def call(root, cli, head, model):
    try:
        validate(model)
    except (ValueError, TypeError):
        return response("Invalid model. Use declared Boolean flags, bounded transitions and head file:line sources.", True)
    try:
        # Persistent across MCP reconnects. An interrupted evaluation remains visible.
        (root / "started").touch(exist_ok=False)
    except OSError:
        return response("The one simulation for this review was already requested.", True)
    try:
        result, path = simulate(cli, model)
    except (OSError, subprocess.SubprocessError, ValueError, TypeError, KeyError, IndexError):
        result, path = "evaluation_failed", []
    record = {"status": "executed", "head": head, "result": result, "detail": DETAIL[result],
              "bounds": "Up to 64 samples of 8 steps, seed 42, 15 seconds", "command": "quint " + " ".join(COMMAND),
              "source_mapping": [t["source"] for t in model["transitions"]], "model": model, "trace": path}
    temp = root / "result.tmp"
    temp.write_text(json.dumps(record))
    temp.replace(root / "result.json")
    return response(json.dumps({k: record[k] for k in ("result", "trace", "detail", "bounds")}))


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from stdio_mcp import serve
    folder, launcher, revision = sys.argv[1:]
    serve("quint", [TOOL], lambda name, args: call(Path(folder), launcher, revision, args))
