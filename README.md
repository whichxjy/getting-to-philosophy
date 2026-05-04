# Getting to Philosophy

A reproducible Python experiment for testing Wikipedia's
"Getting to Philosophy" phenomenon.

The idea: start from a Wikipedia article, repeatedly follow the first valid
link in the article body, and record whether the path eventually reaches
`Philosophy`.

This project follows the common rule set described by Wikipedia's
[`Wikipedia:Getting to Philosophy`](https://en.wikipedia.org/wiki/Wikipedia:Getting_to_Philosophy)
page:

- Follow the first non-parenthesized, non-italicized link in the article body.
- Ignore infoboxes, hatnotes, external links, red links, and non-article links.
- Stop on `Philosophy`, a loop, a dead end, or the configured maximum depth.

## Setup

```bash
uv sync
```

## Usage

Trace a single page:

```bash
uv run gtp trace "Albert Einstein"
```

Use a different target:

```bash
uv run gtp trace "Computer science" --target "Knowledge"
```

Control traversal depth:

```bash
uv run gtp trace "Python (programming language)" --max-depth 50
```

Adjust the polite delay between Wikipedia API requests:

```bash
uv run gtp trace "Computer science" --delay 1.0
```

## Interactive Demo

An interactive static demo is available in `docs/`. It can be served directly
by GitHub Pages and runs entirely in the browser by calling the Wikipedia API.

The demo supports custom start articles, a custom target, maximum step limits,
loop detection, dead-end detection, not-found errors, progress rendering, and
copyable path/JSON output.

```bash
open docs/index.html
```

## Output

```text
Albert Einstein
-> Physicist
-> Natural science
-> Branches of science
-> Formal science
-> Science
-> Knowledge
-> Awareness
-> Philosophy

status: reached
steps: 8
```

## Development

```bash
uv run pytest
```

## Notes

Wikipedia pages change over time, so paths and aggregate statistics are not
stable. The goal of this project is to make the experiment reproducible by
encoding the traversal rules explicitly.
