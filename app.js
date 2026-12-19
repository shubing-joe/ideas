const state = {
  items: [],
  query: "",
  sort: "score-desc",
  priority: "all",
};

const collator = new Intl.Collator("zh-Hans");
const grid = document.querySelector("#catalog-grid");
const searchInput = document.querySelector("#search");
const sortSelect = document.querySelector("#sort-select");
const prioritySelect = document.querySelector("#priority-select");
const resultCount = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");
const errorState = document.querySelector("#error-state");
const clearSearch = document.querySelector("#clear-search");

function text(value) {
  return document.createTextNode(String(value));
}

function element(tagName, className, content) {
  const node = document.createElement(tagName);
  if (className) {
    node.className = className;
  }
  if (content !== undefined) {
    node.append(text(content));
  }
  return node;
}

function formatScore(value) {
  return Number(value).toLocaleString("zh-CN", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
}

function formatRatio(value) {
  return Number(value).toLocaleString("zh-CN", {
    maximumFractionDigits: 1,
  }) + "×";
}

function detailRow(label, value, className = "") {
  const row = document.createElement("div");
  const term = element("dt", "", label);
  const description = element("dd", className, value);
  row.append(term, description);
  return row;
}

function metric(label, value) {
  const box = element("div", "metric");
  box.append(element("span", "metric-label", label));
  box.append(element("strong", "metric-value", value));
  return box;
}

function createCard(item) {
  const card = element("article", "idea-card");
  card.dataset.candidateId = item.candidate_id;

  const top = element("div", "card-top");
  top.append(element("span", "status-badge", item.verification_status));
  top.append(element("span", "priority-badge", item.research_priority));
  card.append(top);

  card.append(element("h3", "", item.title_zh));

  const metrics = element("div", "metrics");
  metrics.append(metric("单兵指数（0–100 估算）", formatScore(item.score)));
  metrics.append(metric("傻瓜指数（估算倍数）", formatRatio(item.estimated_ratio)));
  card.append(metrics);

  const details = document.createElement("details");
  const summary = element("summary", "", "展开白名单详情");
  const list = element("dl", "detail-list");
  list.append(detailRow("候选 ID", item.candidate_id, "detail-id"));
  list.append(detailRow("标题", item.title_zh));
  list.append(detailRow("单兵指数", formatScore(item.score) + " / 100"));
  list.append(detailRow("傻瓜指数", formatRatio(item.estimated_ratio)));
  list.append(detailRow("研究优先级", item.research_priority));
  list.append(detailRow("状态", item.verification_status));
  list.append(detailRow("参考线索数", item.paper_count));
  details.append(summary, list);
  card.append(details);

  return card;
}

function sortedItems(items) {
  const sorted = [...items];
  const field = state.sort === "ratio-desc" ? "estimated_ratio" : "score";
  sorted.sort((left, right) => {
    const difference = Number(right[field]) - Number(left[field]);
    return difference || collator.compare(left.candidate_id, right.candidate_id);
  });
  return sorted;
}

function visibleItems() {
  const query = state.query.trim().toLocaleLowerCase("zh-Hans");
  return sortedItems(
    state.items.filter((item) => {
      const matchesPriority = state.priority === "all" || item.research_priority === state.priority;
      if (!matchesPriority) {
        return false;
      }
      if (!query) {
        return true;
      }
      const searchable = [item.title_zh, item.candidate_id, item.research_priority]
        .join(" ")
        .toLocaleLowerCase("zh-Hans");
      return searchable.includes(query);
    }),
  );
}

function render() {
  const items = visibleItems();
  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.append(createCard(item)));
  grid.replaceChildren(fragment);
  resultCount.textContent = "显示 " + items.length + " / " + state.items.length + " 条";
  emptyState.hidden = items.length !== 0;
}

function populatePriorities() {
  const priorities = [...new Set(state.items.map((item) => item.research_priority))].sort(collator.compare);
  priorities.forEach((priority) => {
    const option = element("option", "", priority);
    option.value = priority;
    prioritySelect.append(option);
  });
}

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  render();
});

sortSelect.addEventListener("change", (event) => {
  state.sort = event.target.value;
  render();
});

prioritySelect.addEventListener("change", (event) => {
  state.priority = event.target.value;
  render();
});

clearSearch.addEventListener("click", () => {
  state.query = "";
  state.priority = "all";
  searchInput.value = "";
  prioritySelect.value = "all";
  render();
  searchInput.focus();
});

fetch("ideas.json", { cache: "no-store" })
  .then((response) => {
    if (!response.ok) {
      throw new Error("catalog unavailable");
    }
    return response.json();
  })
  .then((items) => {
    if (!Array.isArray(items) || items.length !== 408) {
      throw new Error("catalog shape invalid");
    }
    state.items = items;
    populatePriorities();
    render();
  })
  .catch(() => {
    grid.replaceChildren();
    resultCount.textContent = "目录读取失败";
    errorState.hidden = false;
  });
