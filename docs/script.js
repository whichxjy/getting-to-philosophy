const pathList = document.querySelector("[data-path-list]");
const traceButton = document.querySelector("[data-trace-button]");
const nodes = Array.from(document.querySelectorAll(".path-node"));

let timerIds = [];

function setProgress(index) {
  if (!pathList || nodes.length <= 1) {
    return;
  }

  const progress = (index / (nodes.length - 1)) * 100;
  pathList.style.setProperty("--progress", `${progress}%`);
}

function resetTrace() {
  timerIds.forEach((timerId) => window.clearTimeout(timerId));
  timerIds = [];
  nodes.forEach((node, index) => {
    node.classList.toggle("is-active", index === 0);
  });
  setProgress(0);
}

function playTrace() {
  resetTrace();

  nodes.forEach((node, index) => {
    const timerId = window.setTimeout(() => {
      node.classList.add("is-active");
      setProgress(index);
    }, index * 420);
    timerIds.push(timerId);
  });
}

traceButton?.addEventListener("click", () => {
  document.querySelector(".journey")?.scrollIntoView({ behavior: "smooth" });
  window.setTimeout(playTrace, 420);
});

const observer = new IntersectionObserver(
  (entries) => {
    const entry = entries.find((item) => item.isIntersecting);
    if (entry) {
      playTrace();
      observer.disconnect();
    }
  },
  { threshold: 0.45 },
);

if (pathList) {
  observer.observe(pathList);
}
