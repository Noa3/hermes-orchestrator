#!/usr/bin/env python3
"""A scripted, OpenAI-compatible model for the desktop E2E — free, offline, deterministic.

Hermes talks to it as a ``custom`` provider (``config.yaml`` → ``model.base_url``). It answers
``GET /v1/models`` and ``POST /v1/chat/completions`` (streamed as SSE or as one JSON body). Every request is
kept, so a test can say what the agent was asked.

What it says is scripted per request with ``POST /__script``: a list of turns, each ``{"when": "<text the
latest user/tool message must contain>", "text": "...", "tool_calls": [{"name": ..., "arguments": {...}}]}``,
optionally with ``"offers": "<tool name>"`` — then only a request that offers that tool matches (Hermes' own side
requests, such as a chat's title, carry the user's text but no tools). The first matching turn is used and consumed; with none matching it replies ``mock reply`` and stops. A string
anywhere in a tool call's arguments may be ``{{match:REGEX}}``: it is replaced by the first group of REGEX found
in the latest input — how a scripted planner passes on the project id its brief named. That is enough to play a
planning agent that stores a plan through this plugin's tool, or a worker that closes its card, and nothing
more: it does not think, and no test may treat its output as a model's.

Usage: python3 tools/mock_model.py --port 0   (prints {"ready": true, "port": N} on the first line)
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

MODEL_ID = "mock-model"
DEFAULT_TEXT = "mock reply"

_lock = threading.Lock()
_script: list[dict[str, Any]] = []
_requests: list[dict[str, Any]] = []


def _latest_input(messages: list[dict[str, Any]]) -> str:
    """The newest user or tool message, as text: what a scripted turn is matched against."""
    for message in reversed(messages):
        if message.get("role") in ("user", "tool"):
            content = message.get("content")
            if isinstance(content, list):
                return " ".join(str(part.get("text", "")) for part in content if isinstance(part, dict))
            return str(content or "")
    return ""


def _all_text(messages: list[dict[str, Any]]) -> str:
    """Every message's text content, system prompt included (a Kanban worker gets its card there)."""
    parts: list[str] = []
    for message in messages:
        content = message.get("content")
        if isinstance(content, list):
            parts += [str(part.get("text", "")) for part in content if isinstance(part, dict)]
        elif content:
            parts.append(str(content))
    return "\n".join(parts)


def _next_turn(latest: str, everything: str, offered: tuple[str, ...] = ()) -> dict[str, Any]:
    """The first scripted turn whose ``when`` occurs in the latest input — or, with ``"scope": "all"``, anywhere
    in the conversation — and, with ``"offers"``, whose tool the request offers; consumed so it answers once."""
    with _lock:
        for index, turn in enumerate(_script):
            haystack = everything if turn.get("scope") == "all" else latest
            if turn.get("offers") and str(turn["offers"]) not in offered:
                continue
            if str(turn.get("when", "")) in haystack:
                return _script.pop(index)
    return {"text": DEFAULT_TEXT}


_MATCH = re.compile(r"^\{\{match:(.+)\}\}$", re.S)


def _fill(value: Any, latest: str) -> Any:
    """Replace every ``{{match:REGEX}}`` string with the first group REGEX finds in ``latest`` (or ``""``)."""
    if isinstance(value, str):
        found = _MATCH.match(value)
        if not found:
            return value
        hit = re.search(found.group(1), latest)
        return (hit.group(1) if hit and hit.groups() else hit.group(0) if hit else "")
    if isinstance(value, list):
        return [_fill(v, latest) for v in value]
    if isinstance(value, dict):
        return {k: _fill(v, latest) for k, v in value.items()}
    return value


def _tool_calls(turn: dict[str, Any], latest: str = "") -> list[dict[str, Any]]:
    return [{"id": f"call_{uuid.uuid4().hex[:12]}", "type": "function",
             "function": {"name": str(call["name"]),
                          "arguments": json.dumps(_fill(call.get("arguments") or {}, latest))}}
            for call in turn.get("tool_calls") or []]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002 (http.server's name); quiet
        return

    def _json(self, status: int, body: Any) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        if self.path.rstrip("/") in ("/v1/models", "/models"):
            return self._json(200, {"object": "list", "data": [
                {"id": MODEL_ID, "object": "model", "owned_by": "e2e", "context_length": 64000}]})
        if self.path == "/__requests":
            with _lock:
                return self._json(200, {"requests": list(_requests), "script_left": len(_script)})
        return self._json(404, {"error": {"message": "not found"}})

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        body = json.loads(self.rfile.read(length) or b"{}")
        if self.path == "/__script":
            with _lock:
                _script.extend(body.get("turns") or [])
            return self._json(200, {"ok": True, "script_left": len(_script)})
        if self.path.rstrip("/") not in ("/v1/chat/completions", "/chat/completions"):
            return self._json(404, {"error": {"message": "not found"}})

        messages = body.get("messages") or []
        latest = _latest_input(messages)
        everything = _all_text(messages)
        offered = tuple(str(t.get("function", {}).get("name")) for t in body.get("tools") or [])
        turn = _next_turn(latest, everything, offered)
        calls = _tool_calls(turn, latest)
        with _lock:
            _requests.append({"latest": latest[:4000], "chars": len(everything),
                              "tools": [t.get("function", {}).get("name")
                                                               for t in body.get("tools") or []],
                              "answered": {"text": turn.get("text", ""), "tool_calls": [c["function"]["name"]
                                                                                       for c in calls]}})
        finish = "tool_calls" if calls else "stop"
        created = int(time.time())
        completion_id = f"chatcmpl-{uuid.uuid4().hex[:16]}"
        text = str(turn.get("text", ""))
        usage = {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}

        if not body.get("stream"):
            message: dict[str, Any] = {"role": "assistant", "content": text or None}
            if calls:
                message["tool_calls"] = calls
            return self._json(200, {"id": completion_id, "object": "chat.completion", "created": created,
                                    "model": MODEL_ID, "usage": usage,
                                    "choices": [{"index": 0, "message": message, "finish_reason": finish}]})

        self.send_response(200)
        self.send_header("content-type", "text/event-stream")
        self.send_header("cache-control", "no-cache")
        self.send_header("connection", "close")
        self.end_headers()

        def chunk(delta: dict[str, Any], finish_reason: str | None = None, with_usage: bool = False) -> None:
            payload: dict[str, Any] = {"id": completion_id, "object": "chat.completion.chunk", "created": created,
                                       "model": MODEL_ID,
                                       "choices": [{"index": 0, "delta": delta, "finish_reason": finish_reason}]}
            if with_usage:
                payload["usage"] = usage
            self.wfile.write(f"data: {json.dumps(payload)}\n\n".encode())
            self.wfile.flush()

        chunk({"role": "assistant", "content": ""})
        if text:
            chunk({"content": text})
        for index, call in enumerate(calls):
            chunk({"tool_calls": [{"index": index, "id": call["id"], "type": "function",
                                   "function": {"name": call["function"]["name"],
                                                "arguments": call["function"]["arguments"]}}]})
        chunk({}, finish, with_usage=True)
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()
        self.close_connection = True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--port", type=int, default=0)
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(json.dumps({"ready": True, "port": server.server_address[1]}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
