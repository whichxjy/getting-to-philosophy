from __future__ import annotations

from collections.abc import Callable

from getting_to_philosophy.api import WikipediaClient
from getting_to_philosophy.models import TraceResult, TraceStatus
from getting_to_philosophy.parser import first_valid_link_title


def trace(
    start: str,
    *,
    target: str = "Philosophy",
    max_depth: int = 100,
    client: WikipediaClient | None = None,
    on_visit: Callable[[str], None] | None = None,
) -> TraceResult:
    wiki = client or WikipediaClient()
    path: list[str] = []
    seen: set[str] = set()
    current = start

    for _ in range(max_depth + 1):
        page = wiki.fetch_page(current)
        current = page.title

        if current in seen:
            path.append(current)
            return TraceResult(path=path, status=TraceStatus.LOOP)

        path.append(current)
        seen.add(current)
        if on_visit is not None:
            on_visit(current)

        if current.casefold() == target.casefold():
            return TraceResult(path=path, status=TraceStatus.REACHED)

        next_title = first_valid_link_title(page.html)
        if next_title is None:
            return TraceResult(path=path, status=TraceStatus.DEAD_END)

        current = next_title

    return TraceResult(path=path, status=TraceStatus.MAX_DEPTH)
