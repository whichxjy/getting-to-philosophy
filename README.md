# Getting to Philosophy

A static browser app for exploring Wikipedia's
[Getting to Philosophy](https://en.wikipedia.org/wiki/Wikipedia:Getting_to_Philosophy)
phenomenon.

The idea is simple: start from an English Wikipedia article, follow the first
valid link in the main article text, then repeat the process on each subsequent
article. Many paths eventually reach `Philosophy`; others may fall into loops,
hit pages without a valid next link, or stop because the article cannot be
found.

This project turns that rule into an inspectable browser experience. It fetches
articles from the Wikipedia API, applies the traversal rules in client-side
JavaScript, and renders the resulting path step by step.

## Try it

The app is a static site under [`docs/`](docs/), so it can be published directly
with GitHub Pages.

To run it locally, open [`docs/index.html`](docs/index.html) in a browser:

```bash
open docs/index.html
```

No build step or backend service is required.

## Features

- Custom start article and target article.
- Configurable maximum step count.
- Loop, dead-end, not-found, manual-stop, and maximum-depth states.
- Incremental path rendering with links back to Wikipedia.
- Suggested articles when an exact start article is not found.

## Traversal rules

- Follow the first non-parenthesized, non-italicized article link in the page
  body.
- Ignore infoboxes, hatnotes, tables, navigation, external links, red links,
  and non-article namespaces.
- Stop on target reached, loop detected, dead end, article not found, manual
  stop, or maximum depth.

## Project structure

```text
docs/
  index.html
  script.js
  styles.css
```

The `docs/` directory is suitable for GitHub Pages.

## Notes

Wikipedia pages change over time, so paths are not stable. The app encodes the
traversal rules explicitly so results are easy to inspect and debug.
