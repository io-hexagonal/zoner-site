// SPDX-License-Identifier: FSL-1.1-ALv2

const COPIED_RESET_MS = 1800;

export function nextTabIndex(currentIndex, key, total) {
  if (total <= 0) {
    return null;
  }
  switch (key) {
    case "ArrowRight":
      return (currentIndex + 1) % total;
    case "ArrowLeft":
      return (currentIndex - 1 + total) % total;
    case "Home":
      return 0;
    case "End":
      return total - 1;
    default:
      return null;
  }
}

export function visibleStageNames(allStages, selectedStage) {
  if (selectedStage === "all") {
    return [...allStages];
  }
  return allStages.filter((stage) => stage === selectedStage);
}

export async function copyText(text, clipboard = globalThis.navigator?.clipboard) {
  if (clipboard?.writeText === undefined) {
    return false;
  }
  try {
    await clipboard.writeText(text);
    return true;
  } catch (error) {
    if (typeof DOMException !== "undefined" && error instanceof DOMException) {
      return false;
    }
    if (error && error.name === "NotAllowedError") {
      return false;
    }
    throw error;
  }
}

function selectElementContents(element) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  const selection = window.getSelection();
  if (!selection) {
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

function initInstallTabs(container) {
  const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
  const panels = Array.from(container.querySelectorAll('[role="tabpanel"]'));
  if (tabs.length === 0 || panels.length === 0) {
    return;
  }

  const activate = (selectedIndex, { focus = false } = {}) => {
    tabs.forEach((tab, index) => {
      const selected = index === selectedIndex;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      const panelId = tab.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : panels[index];
      if (panel) {
        panel.hidden = !selected;
      }
      if (selected && focus) {
        tab.focus();
      }
    });
  };

  container.classList.add("is-enhanced");
  const initialIndex = Math.max(0, tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true"));
  activate(initialIndex);

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(index));
    tab.addEventListener("keydown", (event) => {
      const next = nextTabIndex(index, event.key, tabs.length);
      if (next !== null) {
        event.preventDefault();
        activate(next, { focus: true });
      }
    });
  });
}

function initSpecimenTabs(tablist) {
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"][data-stage-filter]'));
  const specimen = tablist.closest(".glass-content");
  if (!specimen || tabs.length === 0) {
    return;
  }
  const stageElements = Array.from(specimen.querySelectorAll("[data-stage]"));
  const allStages = stageElements.map((element) => element.dataset.stage);

  const applyFilter = (selectedIndex, { focus = false } = {}) => {
    const selectedStage = tabs[selectedIndex].dataset.stageFilter ?? "all";
    const visible = new Set(visibleStageNames(allStages, selectedStage));

    tabs.forEach((tab, index) => {
      const selected = index === selectedIndex;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) {
        tab.focus();
      }
    });

    stageElements.forEach((element) => {
      element.hidden = !visible.has(element.dataset.stage);
    });
  };

  tablist.classList.add("is-enhanced");
  applyFilter(0);

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => applyFilter(index));
    tab.addEventListener("keydown", (event) => {
      const next = nextTabIndex(index, event.key, tabs.length);
      if (next !== null) {
        event.preventDefault();
        applyFilter(next, { focus: true });
      }
    });
  });
}

function initCopyButtons(root) {
  const status = root.querySelector("[data-copy-status]");
  const timers = new WeakMap();

  root.querySelectorAll("button[data-copy-target]").forEach((button) => {
    const defaultLabel = button.textContent.trim();

    button.addEventListener("click", async () => {
      const targetId = button.dataset.copyTarget;
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target) {
        return;
      }

      const text = target.textContent.trim();
      const copied = await copyText(text);

      clearTimeout(timers.get(button));
      if (copied) {
        button.textContent = "Copied";
        button.classList.add("is-copied");
        if (status) {
          status.textContent = "Command copied to clipboard.";
        }
      } else {
        selectElementContents(target);
        button.textContent = "Selected";
        button.classList.remove("is-copied");
        if (status) {
          status.textContent = "Command selected. Press Control or Command plus C to copy.";
        }
      }

      timers.set(
        button,
        setTimeout(() => {
          button.textContent = defaultLabel;
          button.classList.remove("is-copied");
        }, COPIED_RESET_MS),
      );
    });
  });
}

if (typeof document !== "undefined") {
  document.querySelectorAll("[data-install-tabs]").forEach(initInstallTabs);
  document.querySelectorAll(".specimen-tabs").forEach(initSpecimenTabs);
  initCopyButtons(document);
}
