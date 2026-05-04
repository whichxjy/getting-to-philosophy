from __future__ import annotations

from bs4 import Tag

ARTICLE_PATH_PREFIX = "/wiki/"
IGNORED_NAMESPACES = (
    "Category:",
    "File:",
    "Help:",
    "Portal:",
    "Special:",
    "Talk:",
    "Template:",
    "Wikipedia:",
)


def is_valid_article_link(link: Tag) -> bool:
    href = link.get("href")
    if not isinstance(href, str):
        return False
    if not href.startswith(ARTICLE_PATH_PREFIX):
        return False
    title = href.removeprefix(ARTICLE_PATH_PREFIX).split("#", 1)[0]
    if not title:
        return False
    if ":" in title and title.split(":", 1)[0] + ":" in IGNORED_NAMESPACES:
        return False
    if "new" in link.get("class", []):
        return False
    return True


def is_inside_italic(link: Tag) -> bool:
    return link.find_parent(["i", "em"]) is not None
