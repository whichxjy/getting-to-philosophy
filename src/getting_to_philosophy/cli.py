from __future__ import annotations

import argparse
import sys

from getting_to_philosophy.api import WikipediaApiError, WikipediaClient
from getting_to_philosophy.tracer import trace


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="gtp",
        description="Trace Wikipedia first-link paths toward Philosophy.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    trace_parser = subparsers.add_parser("trace", help="trace one Wikipedia page")
    trace_parser.add_argument("title", help="starting article title")
    trace_parser.add_argument("--target", default="Philosophy", help="target article")
    trace_parser.add_argument("--lang", default="en", help="Wikipedia language code")
    trace_parser.add_argument("--max-depth", type=int, default=100)
    trace_parser.add_argument(
        "--delay",
        type=float,
        default=0.5,
        help="seconds to wait before each Wikipedia API request",
    )

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.command == "trace":
        client = WikipediaClient(language=args.lang, delay=args.delay)
        try:
            result = trace(
                args.title,
                target=args.target,
                max_depth=args.max_depth,
                client=client,
            )
        except WikipediaApiError as error:
            print(f"error: {error}", file=sys.stderr)
            return 1

        print(result.path[0])
        for title in result.path[1:]:
            print(f"-> {title}")
        print()
        print(f"status: {result.status.value}")
        print(f"steps: {result.steps}")
        return 0

    parser.error(f"unknown command: {args.command}")
    return 2
