from __future__ import annotations

from getting_to_philosophy.parser import first_valid_link_title, update_parenthesis_depth


def page_html(inner: str) -> str:
    return f'<div class="mw-parser-output">{inner}</div>'


def test_first_valid_link_returns_first_body_article_link() -> None:
    html = page_html('<p>A <a href="/wiki/Valid_page">valid page</a>.</p>')

    assert first_valid_link_title(html) == "Valid page"


def test_first_valid_link_skips_parenthesized_links() -> None:
    html = page_html(
        '<p>A topic (<a href="/wiki/Skipped">skipped</a>) is a '
        '<a href="/wiki/Valid_page">valid page</a>.</p>'
    )

    assert first_valid_link_title(html) == "Valid page"


def test_first_valid_link_skips_italic_links() -> None:
    html = page_html(
        '<p><i><a href="/wiki/Skipped">Skipped</a></i> '
        '<a href="/wiki/Valid_page">valid page</a>.</p>'
    )

    assert first_valid_link_title(html) == "Valid page"


def test_first_valid_link_skips_non_article_links() -> None:
    html = page_html(
        '<p><a href="/wiki/Help:Contents">Help</a> '
        '<a href="https://example.com">external</a> '
        '<a href="/wiki/Valid_page">valid page</a>.</p>'
    )

    assert first_valid_link_title(html) == "Valid page"


def test_first_valid_link_strips_section_fragments() -> None:
    html = page_html('<p>A <a href="/wiki/Valid_page#Section">valid page</a>.</p>')

    assert first_valid_link_title(html) == "Valid page"


def test_first_valid_link_skips_infobox() -> None:
    html = page_html(
        '<table class="infobox"><tr><td><a href="/wiki/Skipped">Skipped</a></td></tr></table>'
        '<p><a href="/wiki/Valid_page">valid page</a>.</p>'
    )

    assert first_valid_link_title(html) == "Valid page"


def test_update_parenthesis_depth_handles_ascii_and_full_width_parentheses() -> None:
    assert update_parenthesis_depth("a (b", 0) == 1
    assert update_parenthesis_depth("c) d", 1) == 0
    assert update_parenthesis_depth("a （b", 0) == 1
    assert update_parenthesis_depth("c） d", 1) == 0
