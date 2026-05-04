const WIKI_ENDPOINT = "https://en.wikipedia.org/w/api.php";
const IGNORED_NAMESPACES = new Set([
  "Category:",
  "File:",
  "Help:",
  "Portal:",
  "Special:",
  "Talk:",
  "Template:",
  "Wikipedia:",
]);

const form = document.querySelector("[data-trace-form]");
const startInput = form?.elements.start;
const runButton = document.querySelector("[data-run-button]");
const stopButton = document.querySelector("[data-stop-button]");
const pathList = document.querySelector("[data-path-list]");
const pathStart = document.querySelector("[data-path-start]");
const pathEnd = document.querySelector("[data-path-end]");
const pathCueAbove = document.querySelector("[data-path-cue-above]");
const pathCueBelow = document.querySelector("[data-path-cue-below]");
const nodeTemplate = document.querySelector("[data-node-template]");
const resultCard = document.querySelector("[data-result-card]");
const statusLabel = document.querySelector("[data-status-label]");
const statusMessage = document.querySelector("[data-status-message]");
const resultSteps = document.querySelector("[data-result-steps]");
const traceTitle = document.querySelector("[data-trace-title]");
const copyPathButton = document.querySelector("[data-copy-path]");
const copyJsonButton = document.querySelector("[data-copy-json]");
const suggestions = document.querySelector("[data-suggestions]");

let controller = null;
let latestResult = null;
let renderedNodes = [];

const statuses = {
  idle: ["Ready", "Try Apple, Computer science, or any English Wikipedia article."],
  tracing: ["Tracing", "Fetching the next first valid link..."],
  reached: ["Reached", "The path reached the target article."],
  loop: ["Loop detected", "The path returned to an article it already visited."],
  dead_end: ["Dead end", "The article exists, but no valid first link matched the rules."],
  not_found: ["Article not found", "Wikipedia could not find one of the requested articles."],
  max_depth: ["Max depth reached", "The trace stopped at the configured step limit."],
  stopped: ["Stopped", "The trace was stopped manually."],
  error: ["Error", "The trace failed before it could finish."],
};

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  runTrace({
    start: String(data.get("start") || "").trim(),
    target: String(data.get("target") || "Philosophy").trim(),
    maxSteps: Number(data.get("maxSteps") || 100),
  });
});

stopButton?.addEventListener("click", () => {
  controller?.abort();
});

document.querySelectorAll("[data-example]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!startInput) {
      return;
    }
    startInput.value = button.dataset.example || "";
    form.requestSubmit();
  });
});

suggestions?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-suggestion]");
  if (!button || !startInput) {
    return;
  }
  startInput.value = button.dataset.suggestion || "";
  form.requestSubmit();
});

pathList?.addEventListener("scroll", () => {
  updatePathCues();
});

pathCueAbove?.addEventListener("click", () => {
  scrollMiddlePath("up");
});

pathCueBelow?.addEventListener("click", () => {
  scrollMiddlePath("down");
});

copyPathButton?.addEventListener("click", () => {
  if (!latestResult) {
    return;
  }
  navigator.clipboard.writeText(latestResult.path.join(" -> "));
});

copyJsonButton?.addEventListener("click", () => {
  if (!latestResult) {
    return;
  }
  navigator.clipboard.writeText(JSON.stringify(latestResult, null, 2));
});

renderInitialPath();

async function runTrace({ start, target, maxSteps }) {
  if (!start || !target) {
    setStatus("error", "Both start and target articles are required.");
    return;
  }

  controller?.abort();
  controller = new AbortController();
  latestResult = {
    start,
    target,
    status: "tracing",
    steps: 0,
    path: [],
    loopStart: null,
  };

  resetUi(start, target);
  setStatus("tracing");
  setRunning(true);

  const seen = new Map();
  let current = start;

  try {
    for (let depth = 0; depth <= maxSteps; depth += 1) {
      const page = await fetchPage(current, controller.signal);
      current = page.title;

      if (seen.has(current)) {
        latestResult.path.push(current);
        appendNode(current, {
          badge: "loop",
          tone: "loop",
          duplicateOf: seen.get(current),
        });
        finish("loop", {
          loopStart: seen.get(current),
          message: `The trace returned to "${current}" at step ${depth}.`,
        });
        return;
      }

      seen.set(current, latestResult.path.length);
      latestResult.path.push(current);
      appendNode(current);
      updateStats(latestResult.path.length - 1, latestResult.path.length);

      if (sameTitle(current, target)) {
        markLastNode("reached", "target");
        finish("reached", {
          message: `Reached "${page.title}" in ${latestResult.path.length - 1} steps.`,
        });
        return;
      }

      if (depth === maxSteps) {
        markLastNode("max-depth", "limit");
        finish("max_depth", {
          message: `Stopped after ${maxSteps} steps.`,
        });
        return;
      }

      const nextTitle = firstValidLinkTitle(page.html);
      if (!nextTitle) {
        markLastNode("dead-end", "dead end");
        const alternatives =
          latestResult.path.length === 1
            ? await searchArticles(start, controller.signal)
            : [];
        finish("dead_end", {
          message:
            alternatives.length > 0
              ? `"${page.title}" is a page, but its lead has no valid first link under these rules. Try a more specific article.`
              : `"${page.title}" has no valid first link under the current rules.`,
          suggestions: alternatives,
        });
        return;
      }

      current = nextTitle;
    }
  } catch (error) {
    if (error.name === "AbortError") {
      finish("stopped", { message: "Trace stopped by user." });
      return;
    }

    const status = error.name === "ArticleNotFoundError" ? "not_found" : "error";
    const alternatives =
      status === "not_found" ? await searchArticles(start, controller.signal) : [];
    finish(status, {
      message:
        alternatives.length > 0
          ? `No exact article was found for "${start}". Try one of these results.`
          : error.message,
      suggestions: alternatives,
    });
  } finally {
    setRunning(false);
  }
}

async function fetchPage(title, signal) {
  const params = new URLSearchParams({
    action: "parse",
    format: "json",
    formatversion: "2",
    origin: "*",
    page: title,
    prop: "text",
    redirects: "1",
  });

  const response = await fetch(`${WIKI_ENDPOINT}?${params}`, { signal });
  if (!response.ok) {
    throw new Error(`Wikipedia returned HTTP ${response.status}.`);
  }

  const payload = await response.json();
  if (payload.error) {
    const error = new Error(payload.error.info || `Article not found: ${title}`);
    error.name = payload.error.code === "missingtitle" ? "ArticleNotFoundError" : "Error";
    throw error;
  }

  return {
    title: payload.parse.title,
    html: payload.parse.text,
  };
}

async function searchArticles(term, signal) {
  if (!term) {
    return [];
  }

  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    list: "search",
    srnamespace: "0",
    srlimit: "5",
    srsearch: term,
  });

  try {
    const response = await fetch(`${WIKI_ENDPOINT}?${params}`, { signal });
    if (!response.ok) {
      return [];
    }

    const payload = await response.json();
    return (payload.query?.search || [])
      .map((item) => item.title)
      .filter((title) => title.toLocaleLowerCase() !== term.toLocaleLowerCase());
  } catch {
    return [];
  }
}

function firstValidLinkTitle(html) {
  const documentFragment = new DOMParser().parseFromString(html, "text/html");
  const body = documentFragment.querySelector(".mw-parser-output");
  if (!body) {
    return null;
  }

  removeNonBodyContent(body);

  for (const paragraph of body.querySelectorAll(":scope > p")) {
    const link = firstValidLinkInParagraph(paragraph);
    if (link) {
      return titleFromLink(link);
    }
  }

  return null;
}

function removeNonBodyContent(body) {
  const selectors = [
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
  ];

  body.querySelectorAll(selectors.join(",")).forEach((node) => node.remove());
}

function firstValidLinkInParagraph(paragraph) {
  const walker = document.createTreeWalker(
    paragraph,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  let parenDepth = 0;
  let node = walker.nextNode();

  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      parenDepth = updateParenthesisDepth(node.textContent || "", parenDepth);
    } else if (node.nodeName.toLowerCase() === "a") {
      if (parenDepth === 0 && !isInsideItalic(node) && isValidArticleLink(node)) {
        return node;
      }
    }

    node = walker.nextNode();
  }

  return null;
}

function updateParenthesisDepth(text, depth) {
  let nextDepth = depth;
  for (const char of text) {
    if (char === "(" || char === "（") {
      nextDepth += 1;
    } else if ((char === ")" || char === "）") && nextDepth > 0) {
      nextDepth -= 1;
    }
  }
  return nextDepth;
}

function isValidArticleLink(link) {
  const href = link.getAttribute("href");
  if (!href || !href.startsWith("/wiki/")) {
    return false;
  }

  const title = href.replace("/wiki/", "").split("#")[0];
  if (!title) {
    return false;
  }

  const namespace = title.includes(":") ? `${title.split(":", 1)[0]}:` : "";
  if (IGNORED_NAMESPACES.has(namespace)) {
    return false;
  }

  return !link.classList.contains("new");
}

function isInsideItalic(link) {
  return Boolean(link.closest("i, em"));
}

function titleFromLink(link) {
  const href = link.getAttribute("href") || "";
  const title = href.replace("/wiki/", "").split("#")[0];
  return decodeURIComponent(title).replaceAll("_", " ");
}

function resetUi(start, target) {
  renderedNodes = [];
  clearPathNodes();
  traceTitle.textContent = `${start} to ${target}`;
  updateStats(0, 0);
  copyPathButton.disabled = true;
  copyJsonButton.disabled = true;
  renderSuggestions([]);
}

function appendNode(title, options = {}) {
  const index = renderedNodes.length + 1;
  const item = {
    title,
    badge: options.badge || (index === 1 ? "start" : ""),
    tone: options.tone || (index === 1 ? "start" : ""),
  };

  renderedNodes.push(item);
  appendPathNode(item, index - 1);
}

function markLastNode(tone, badge = "") {
  const last = renderedNodes[renderedNodes.length - 1];
  if (last) {
    last.tone = tone;
    if (badge) {
      last.badge = badge;
    }
    updateRenderedNode(pathEnd?.lastElementChild, last, renderedNodes.length - 1);
  }
}

function clearPathNodes() {
  pathStart?.replaceChildren();
  pathList?.replaceChildren();
  pathEnd?.replaceChildren();
  updatePathCues();
}

function appendPathNode(item, itemIndex) {
  const node = createPathNode(item, itemIndex);

  if (itemIndex === 0) {
    pathStart?.append(node);
    updatePathCues();
    return;
  }

  const previousEnd = pathEnd?.firstElementChild;
  if (previousEnd) {
    pathList?.append(previousEnd);
  }

  pathEnd?.append(node);

  if (pathList) {
    pathList.scrollTop = pathList.scrollHeight;
  }

  updatePathCues();
}

function createPathNode(item, itemIndex) {
  const node = nodeTemplate.content.firstElementChild.cloneNode(true);
  updateRenderedNode(node, item, itemIndex);
  return node;
}

function updateRenderedNode(node, item, itemIndex) {
  if (!node) {
    return;
  }

  const link = node.querySelector(".node-title");
  node.querySelector(".node-index").textContent = String(itemIndex + 1).padStart(2, "0");
  link.textContent = item.title;
  link.href = wikipediaArticleUrl(item.title);
  node.querySelector(".node-badge").textContent = item.badge;
  node.dataset.tone = item.tone;
}

function wikipediaArticleUrl(title) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
}

function scrollMiddlePath(direction) {
  if (!pathList) {
    return;
  }

  const targetTop = direction === "up" ? 0 : pathList.scrollHeight - pathList.clientHeight;
  pathList.scrollTo({ top: targetTop, behavior: "smooth" });
  window.requestAnimationFrame(updatePathCues);
}

function updatePathCues() {
  if (!pathList || !pathCueAbove || !pathCueBelow) {
    return;
  }

  const nodes = Array.from(pathList.children);
  if (nodes.length === 0 || pathList.scrollHeight <= pathList.clientHeight + 1) {
    pathCueAbove.hidden = true;
    pathCueBelow.hidden = true;
    return;
  }

  const visibleTop = pathList.scrollTop;
  const visibleBottom = visibleTop + pathList.clientHeight;
  const hiddenAbove = nodes.filter(
    (node) => node.offsetTop + node.offsetHeight < visibleTop + 8,
  ).length;
  const hiddenBelow = nodes.filter((node) => node.offsetTop > visibleBottom - 8).length;

  pathCueAbove.hidden = hiddenAbove === 0;
  pathCueBelow.hidden = hiddenBelow === 0;
  pathCueAbove.setAttribute("aria-label", "Scroll to earlier steps");
  pathCueBelow.setAttribute("aria-label", "Scroll to later steps");
}

function finish(status, options = {}) {
  latestResult.status = status;
  latestResult.steps = Math.max(0, latestResult.path.length - 1);
  latestResult.loopStart = options.loopStart ?? null;
  latestResult.suggestions = options.suggestions || [];

  setStatus(status, options.message);
  renderSuggestions(latestResult.suggestions);
  updateStats(latestResult.steps, latestResult.path.length);
  copyPathButton.disabled = latestResult.path.length === 0;
  copyJsonButton.disabled = latestResult.path.length === 0;
}

function setRunning(isRunning) {
  runButton.disabled = isRunning;
  stopButton.disabled = !isRunning;
}

function setStatus(status, message) {
  const [label, fallback] = statuses[status] || statuses.error;
  resultCard.dataset.status = status;
  statusLabel.textContent = label;
  statusMessage.textContent = message || fallback;
  if (status === "tracing" || status === "idle") {
    renderSuggestions([]);
  }
}

function updateStats(steps) {
  resultSteps.textContent = String(steps);
}

function sameTitle(left, right) {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

function renderInitialPath() {
  latestResult = {
    start: "Apple",
    target: "Philosophy",
    status: "sample",
    steps: 9,
    path: [
      "Apple",
      "Fruit",
      "Botany",
      "Natural science",
      "Empirical evidence",
      "Evidence",
      "Proposition",
      "Meaning (philosophy)",
      "Philosophy of language",
      "Philosophy",
    ],
    loopStart: null,
  };

  latestResult.path.forEach((title) => appendNode(title));
  markLastNode("reached", "target");
  setStatus("reached", 'Sample path: reached "Philosophy" in 9 steps.');
  updateStats(latestResult.steps, latestResult.path.length);
  copyPathButton.disabled = false;
  copyJsonButton.disabled = false;
}

function renderSuggestions(items) {
  if (!suggestions) {
    return;
  }

  suggestions.replaceChildren();
  suggestions.hidden = items.length === 0;

  items.forEach((title) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.suggestion = title;
    button.textContent = title;
    suggestions.append(button);
  });
}
