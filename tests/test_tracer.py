from __future__ import annotations

from dataclasses import dataclass

from getting_to_philosophy.api import WikipediaPage
from getting_to_philosophy.models import TraceStatus
from getting_to_philosophy.tracer import trace


def page_html(link: str | None) -> str:
    if link is None:
        return '<div class="mw-parser-output"><p>No links here.</p></div>'
    href = link.replace(" ", "_")
    return (
        '<div class="mw-parser-output">'
        f'<p><a href="/wiki/{href}">{link}</a></p>'
        "</div>"
    )


@dataclass
class FakeClient:
    pages: dict[str, str]

    def fetch_page(self, title: str) -> WikipediaPage:
        return WikipediaPage(title=title, html=page_html(self.pages[title]))


def test_trace_reaches_target() -> None:
    result = trace(
        "Start",
        target="Philosophy",
        client=FakeClient({"Start": "Middle", "Middle": "Philosophy", "Philosophy": None}),
    )

    assert result.status == TraceStatus.REACHED
    assert result.path == ["Start", "Middle", "Philosophy"]


def test_trace_detects_loop() -> None:
    result = trace(
        "Start",
        target="Philosophy",
        client=FakeClient({"Start": "Middle", "Middle": "Start"}),
    )

    assert result.status == TraceStatus.LOOP
    assert result.path == ["Start", "Middle", "Start"]


def test_trace_detects_dead_end() -> None:
    result = trace(
        "Start",
        target="Philosophy",
        client=FakeClient({"Start": None}),
    )

    assert result.status == TraceStatus.DEAD_END
    assert result.path == ["Start"]
