from __future__ import annotations

from urllib.parse import unquote

from bs4 import BeautifulSoup, NavigableString, Tag

from getting_to_philosophy.rules import is_inside_italic, is_valid_article_link


def first_valid_link_title(html: str) -> str | None:
    soup = BeautifulSoup(html, "html.parser")
    body = soup.select_one(".mw-parser-output")
    if body is None:
        return None

    remove_non_body_content(body)

    for paragraph in body.find_all("p", recursive=False):
        link = first_valid_link_in_paragraph(paragraph)
        if link is not None:
            return title_from_link(link)
    return None


def remove_non_body_content(body: Tag) -> None:
    selectors = [
        ".ambox",
        ".hatnote",
        ".infobox",
        ".metadata",
        ".navbox",
        ".sidebar",
        ".thumb",
        ".vertical-navbox",
        "style",
        "table",
    ]
    for node in body.select(",".join(selectors)):
        node.decompose()


def first_valid_link_in_paragraph(paragraph: Tag) -> Tag | None:
    paren_depth = 0

    for node in paragraph.descendants:
        if isinstance(node, NavigableString):
            paren_depth = update_parenthesis_depth(str(node), paren_depth)
            continue

        if not isinstance(node, Tag) or node.name != "a":
            continue

        if paren_depth > 0:
            continue
        if is_inside_italic(node):
            continue
        if is_valid_article_link(node):
            return node

    return None


def update_parenthesis_depth(text: str, depth: int) -> int:
    for char in text:
        if char in "(（":
            depth += 1
        elif char in ")）" and depth > 0:
            depth -= 1
    return depth


def title_from_link(link: Tag) -> str:
    href = str(link["href"])
    title = href.removeprefix("/wiki/").split("#", 1)[0]
    return unquote(title).replace("_", " ")
