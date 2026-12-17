"""Tiny HTTP server for the signal lab app."""

from __future__ import annotations

import argparse
from collections import defaultdict, deque
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import threading
import time
from urllib.parse import parse_qs, urlparse

from . import __version__
from .simulation import (
    DEFAULT_SEED,
    build_transmission,
    compare_dna,
    daily_hunt,
    decode_relay,
    encode_relay,
    list_presets,
)


PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = PROJECT_ROOT / "web"

# Optional stream rate limit: max concurrent stream slots per client IP.
_STREAM_LOCK = threading.Lock()
_STREAM_COUNTS: dict[str, int] = defaultdict(int)
_DEFAULT_MAX_STREAMS_PER_IP = 3

# Optional simple request throttle for API abuse (sliding window).
_RATE_LOCK = threading.Lock()
_RATE_HITS: dict[str, deque[float]] = defaultdict(deque)
_RATE_WINDOW_SEC = 10.0
_RATE_MAX_HITS = 120


class ReceiverServer(ThreadingHTTPServer):
    # A cold page fetch requests the ES modules and typefaces concurrently.
    request_queue_size = 64


class SignalLabHandler(SimpleHTTPRequestHandler):
    """Serve static files and the signal JSON endpoint."""

    max_streams_per_ip: int = _DEFAULT_MAX_STREAMS_PER_IP
    rate_limit_enabled: bool = True

    def __init__(self, *args: object, **kwargs: object) -> None:
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("X-Murmurarium", "listening")
        self.send_header("X-Spectral-Switchboard", "listening")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path in {"/api/health", "/health"}:
            self._send_json(
                {
                    "ok": True,
                    "name": "murmurarium",
                    "version": __version__,
                    "module": "murmurarium",
                    "engine": "1.0",
                }
            )
            return
        if self.rate_limit_enabled and parsed.path.startswith("/api/") and not self._allow_request():
            self._send_json(
                {"error": "rate limit exceeded", "retryAfter": _RATE_WINDOW_SEC},
                status=HTTPStatus.TOO_MANY_REQUESTS,
            )
            return
        if parsed.path == "/api/transmission":
            self._handle_transmission(parsed.query)
            return
        if parsed.path == "/api/presets":
            self._send_json({"presets": list_presets()})
            return
        if parsed.path == "/api/hunt":
            self._send_json(daily_hunt())
            return
        if parsed.path == "/api/stream":
            self._handle_stream(parsed.query)
            return
        if parsed.path == "/api/relay":
            self._handle_relay_encode(parsed.query)
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if self.rate_limit_enabled and parsed.path.startswith("/api/") and not self._allow_request():
            self._send_json(
                {"error": "rate limit exceeded", "retryAfter": _RATE_WINDOW_SEC},
                status=HTTPStatus.TOO_MANY_REQUESTS,
            )
            return
        if parsed.path not in {"/api/relay/decode", "/api/dna/compare"}:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16_384:
                raise ValueError("Expected a JSON body up to 16 KiB")
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Expected an object")
            if parsed.path == "/api/relay/decode":
                result = {"station": decode_relay(payload.get("code", ""))}
            else:
                left, right = payload.get("left", ""), payload.get("right", "")
                if not isinstance(left, str) or not isinstance(right, str):
                    raise ValueError("Expected DNA strings")
                result = compare_dna(left, right)
        except (TypeError, ValueError, OverflowError, RecursionError):
            self._send_json({"error": "Invalid request payload"}, status=HTTPStatus.BAD_REQUEST)
            return
        self._send_json(result)

    def _client_ip(self) -> str:
        return self.client_address[0] if self.client_address else "unknown"

    def _allow_request(self) -> bool:
        """Return False when the client has exceeded the simple sliding-window limit."""

        ip = self._client_ip()
        now = time.monotonic()
        with _RATE_LOCK:
            hits = _RATE_HITS[ip]
            while hits and now - hits[0] > _RATE_WINDOW_SEC:
                hits.popleft()
            if len(hits) >= _RATE_MAX_HITS:
                return False
            hits.append(now)
            return True

    def _acquire_stream_slot(self) -> bool:
        ip = self._client_ip()
        with _STREAM_LOCK:
            if _STREAM_COUNTS[ip] >= self.max_streams_per_ip:
                return False
            _STREAM_COUNTS[ip] += 1
            return True

    def _release_stream_slot(self) -> None:
        ip = self._client_ip()
        with _STREAM_LOCK:
            _STREAM_COUNTS[ip] = max(0, _STREAM_COUNTS[ip] - 1)
            if _STREAM_COUNTS[ip] == 0:
                _STREAM_COUNTS.pop(ip, None)

    def _handle_transmission(self, query: str) -> None:
        params = parse_qs(query)
        seed = params.get("seed", ["numbers station for houseplants"])[0]
        packets = _parse_int(params.get("packets", ["18"])[0], default=18)
        frequency = _parse_float(params.get("frequency", ["7.13"])[0], default=7.13)
        noise = _parse_float(params.get("noise", ["0.32"])[0], default=0.32)
        t = _parse_float(params.get("t", ["0"])[0], default=0.0)
        if abs(t) > 1e12:
            self._send_json({"error": "Time out of range"}, status=HTTPStatus.BAD_REQUEST)
            return
        mode = params.get("mode", ["voice"])[0]
        modulation = params.get("modulation", ["am"])[0]
        mix_seed = params.get("mix_seed", [""])[0]
        mix_amount = _parse_float(params.get("mix_amount", ["0"])[0], default=0.0)
        self._send_json(
            build_transmission(
                seed=seed,
                packets=packets,
                frequency=frequency,
                noise=noise,
                t=t,
                mode=mode,
                mix_seed=mix_seed,
                mix_amount=mix_amount,
                modulation=modulation,
            )
        )

    def _handle_stream(self, query: str) -> None:
        if not self._acquire_stream_slot():
            self._send_json(
                {
                    "error": "too many concurrent streams from this address",
                    "maxStreamsPerIp": self.max_streams_per_ip,
                },
                status=HTTPStatus.TOO_MANY_REQUESTS,
            )
            return

        params = parse_qs(query)
        seed = params.get("seed", ["numbers station for houseplants"])[0]
        packets = _parse_int(params.get("packets", ["18"])[0], default=18)
        frequency = _parse_float(params.get("frequency", ["7.13"])[0], default=7.13)
        noise = _parse_float(params.get("noise", ["0.32"])[0], default=0.32)
        mode = params.get("mode", ["voice"])[0]
        modulation = params.get("modulation", ["am"])[0]
        mix_seed = params.get("mix_seed", [""])[0]
        mix_amount = _parse_float(params.get("mix_amount", ["0"])[0], default=0.0)
        interval = _parse_float(params.get("interval", ["0.5"])[0], default=0.5)
        interval = max(0.2, min(interval, 2.0))

        try:
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            started = time.monotonic()
            while True:
                elapsed = time.monotonic() - started
                payload = build_transmission(
                    seed=seed,
                    packets=packets,
                    frequency=frequency,
                    noise=noise,
                    t=elapsed,
                    mode=mode,
                    mix_seed=mix_seed,
                    mix_amount=mix_amount,
                    modulation=modulation,
                )
                event = f"data: {json.dumps(payload, separators=(',', ':'))}\n\n"
                self.wfile.write(event.encode("utf-8"))
                self.wfile.flush()
                time.sleep(interval)
        except (BrokenPipeError, ConnectionResetError):
            return
        finally:
            self._release_stream_slot()

    def _handle_relay_encode(self, query: str) -> None:
        params = parse_qs(query)
        code = encode_relay(
            seed=params.get("seed", ["numbers station for houseplants"])[0],
            frequency=_parse_float(params.get("frequency", ["7.13"])[0], default=7.13),
            noise=_parse_float(params.get("noise", ["0.32"])[0], default=0.32),
            packets=_parse_int(params.get("packets", ["18"])[0], default=18),
            mode=params.get("mode", ["voice"])[0],
            modulation=params.get("modulation", ["am"])[0],
            mix_seed=params.get("mix_seed", [""])[0],
            mix_amount=_parse_float(params.get("mix_amount", ["0"])[0], default=0.0),
        )
        self._send_json({"code": code})

    def _send_json(self, payload: dict[str, object], *, status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        print(f"[signal-lab] {self.address_string()} - {format % args}")


def _parse_int(value: str, default: int) -> int:
    try:
        return int(value)
    except ValueError:
        return default


def _parse_float(value: str, default: float) -> float:
    try:
        parsed = float(value)
        return parsed if math.isfinite(parsed) else default
    except ValueError:
        return default


def create_server(
    host: str = "127.0.0.1",
    port: int = 8000,
    *,
    max_streams_per_ip: int = _DEFAULT_MAX_STREAMS_PER_IP,
    rate_limit: bool = True,
) -> ThreadingHTTPServer:
    handler = type(
        "ConfiguredSignalLabHandler",
        (SignalLabHandler,),
        {
            "max_streams_per_ip": max(1, int(max_streams_per_ip)),
            "rate_limit_enabled": bool(rate_limit),
        },
    )
    return ReceiverServer((host, port), handler)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(
        prog="python -m murmurarium",
        description="Murmurarium — generative radio/signal console.",
    )
    parser.add_argument(
        "--host",
        default="127.0.0.1",
        help="Host to bind (default: 127.0.0.1).",
    )
    parser.add_argument(
        "--port",
        default=8000,
        type=int,
        help="Port to bind (default: 8000).",
    )
    parser.add_argument(
        "--max-streams-per-ip",
        default=_DEFAULT_MAX_STREAMS_PER_IP,
        type=int,
        help=f"Cap concurrent SSE streams per client IP (default: {_DEFAULT_MAX_STREAMS_PER_IP}).",
    )
    parser.add_argument(
        "--no-rate-limit",
        action="store_true",
        help="Disable the simple API request rate limiter.",
    )
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--json", action="store_true", help="Print one transmission as JSON and exit.")
    action.add_argument("--write-postcard", type=Path, metavar="NEW.wav", help="Encode a station and message.")
    action.add_argument("--read-postcard", type=Path, metavar="FILE.wav", help="Decode a postcard as JSON.")
    parser.add_argument("--message", help="Message for --write-postcard (up to 240 UTF-8 bytes).")
    parser.add_argument("--seed", default=DEFAULT_SEED, help="Station phrase for a transmission or postcard.")
    parser.add_argument("--frequency", default=7.13, type=float)
    parser.add_argument("--noise", default=0.32, type=float)
    parser.add_argument("--packets", default=18, type=int)
    parser.add_argument("--t", default=0.0, type=float)
    parser.add_argument("--mode", default="voice")
    parser.add_argument("--modulation", default="am")
    parser.add_argument("--mix-seed", default="")
    parser.add_argument("--mix-amount", default=0.0, type=float)
    args = parser.parse_args(argv)

    if args.message is not None and not args.write_postcard:
        parser.error("--message requires --write-postcard")
    if args.read_postcard or args.write_postcard:
        from .postcard import read_postcard, write_postcard

        try:
            if args.read_postcard:
                print(json.dumps(read_postcard(args.read_postcard), ensure_ascii=False))
            else:
                write_postcard(
                    args.write_postcard, args.message or "", seed=args.seed, frequency=args.frequency,
                    noise=args.noise, packets=args.packets, mode=args.mode, modulation=args.modulation,
                    mix_seed=args.mix_seed, mix_amount=args.mix_amount,
                )
                print(f"Wrote {args.write_postcard}")
        except (OSError, ValueError) as error:
            parser.error(str(error))
        return

    if args.json:
        payload = build_transmission(
            seed=args.seed,
            frequency=args.frequency,
            noise=args.noise,
            packets=args.packets,
            t=args.t,
            mode=args.mode,
            modulation=args.modulation,
            mix_seed=args.mix_seed,
            mix_amount=args.mix_amount,
        )
        print(json.dumps(payload, separators=(",", ":")))
        return

    server = create_server(
        args.host,
        args.port,
        max_streams_per_ip=args.max_streams_per_ip,
        rate_limit=not args.no_rate_limit,
    )
    url = f"http://{args.host}:{args.port}"
    print(f"Murmurarium is listening at {url}")
    print("  health  GET /api/health")
    print(f"  version {__version__}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nMurmurarium is quiet.")
    finally:
        server.server_close()
