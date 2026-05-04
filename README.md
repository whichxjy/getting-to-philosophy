# Getting to Philosophy

A static browser demo for Wikipedia's "Getting to Philosophy" phenomenon.

Start from a Wikipedia article, repeatedly follow the first valid body link,
and see whether the path reaches `Philosophy`.

## Demo

Open the static page directly:

```bash
open docs/index.html
```

The demo runs entirely in the browser and calls the Wikipedia API directly. It
supports custom start articles, a custom target, maximum step limits, loop
detection, dead-end detection, not-found errors, progress rendering, and
copyable path/JSON output.

## Traversal Rules

- Follow the first non-parenthesized, non-italicized article link in the page
  body.
- Ignore infoboxes, hatnotes, tables, navigation, external links, red links,
  and non-article namespaces.
- Stop on target reached, loop detected, dead end, article not found, manual
  stop, or maximum depth.

## Project Structure

```text
docs/
  index.html
  script.js
  styles.css
```

The `docs/` directory is suitable for GitHub Pages.

## Notes

Wikipedia pages change over time, so paths are not stable. The browser demo
encodes the traversal rules explicitly so results are easy to inspect.
