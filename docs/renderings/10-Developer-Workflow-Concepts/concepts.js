const fixtures = {
  windows: {
    path: "C:\\Users\\richard\\dev\\tycho-tauri",
    platform: "Windows workspace",
    directories: [
      ".github",
      ".vscode",
      "docs",
      "packages",
      "public",
      "src",
      "src-tauri",
      "tests",
    ],
    files: [
      "AGENTS.md",
      "bun.lock",
      "package.json",
      "playwright.config.ts",
      "README.md",
      "vite.config.ts",
    ],
  },
  linux: {
    path: "~/src/tycho-tauri",
    platform: "Linux workspace",
    directories: [
      ".config",
      ".github",
      "docs",
      "packages",
      "public",
      "src",
      "src-tauri",
      "tests",
    ],
    files: [
      ".env.example",
      "AGENTS.md",
      "bun.lock",
      "package.json",
      "README.md",
      "vite.config.ts",
    ],
  },
};

function entry(name, directory, index) {
  const hidden = name.startsWith(".");
  const type = directory
    ? "Folder"
    : name.endsWith(".ts")
      ? "TypeScript"
      : name.endsWith(".json")
        ? "JSON"
        : "Markdown";
  const size = directory ? "--" : `${(index + 1) * 2}.${index} KB`;
  return `<div class="entry ${directory ? "directory" : ""}${hidden ? " hidden hidden-entry" : ""}" data-entry="${name}">
    <div class="name"><span class="icon">${directory ? "■" : "◆"}</span>${name}</div><div>${type}</div><div class="mono">Today, ${10 + index}:2${index}</div><div class="mono">${size}</div><div class="mono">${hidden ? "Hidden" : ""}</div>
  </div>`;
}

function renderFixture(root, platform) {
  const fixture = fixtures[platform];
  root.querySelectorAll("[data-platform-path]").forEach((node) => {
    node.textContent = fixture.path;
  });
  root.querySelectorAll("[data-platform-label]").forEach((node) => {
    node.textContent = fixture.platform;
  });
  root.querySelectorAll("[data-directory-list]").forEach((node) => {
    node.innerHTML = fixture.directories
      .map((name, index) => entry(name, true, index))
      .join("");
  });
  root.querySelectorAll("[data-file-list]").forEach((node) => {
    node.innerHTML = fixture.files
      .map((name, index) => entry(name, false, index))
      .join("");
  });
}

function setupDemo() {
  const root = document.documentElement;
  let platform = "windows";
  let showHidden = false;
  let selected = false;

  const update = () => {
    document
      .querySelectorAll(".prototype")
      .forEach((prototype) => renderFixture(prototype, platform));
    document.querySelectorAll(".hidden-entry").forEach((node) => {
      node.hidden = !showHidden;
    });
    document.querySelectorAll("[data-hidden-token]").forEach((node) => {
      node.hidden = !showHidden;
    });
    document.querySelectorAll("[data-selection-actions]").forEach((node) => {
      node.hidden = !selected;
    });
    document.querySelectorAll("[data-selection-summary]").forEach((node) => {
      node.textContent = selected
        ? "3 selected · 18.4 MB"
        : "14 items · 3 hidden";
    });
    document.querySelectorAll("[data-state=platform]").forEach((node) => {
      node.textContent = platform === "windows" ? "Windows" : "Linux";
    });
    document.querySelectorAll("[data-state=hidden]").forEach((node) => {
      node.setAttribute("aria-pressed", String(showHidden));
    });
    document.querySelectorAll("[data-state=selection]").forEach((node) => {
      node.setAttribute("aria-pressed", String(selected));
    });
    root.classList.toggle("show-hidden", showHidden);
  };

  document.querySelectorAll("[data-state=platform]").forEach((button) =>
    button.addEventListener("click", () => {
      platform = platform === "windows" ? "linux" : "windows";
      update();
    }),
  );
  document.querySelectorAll("[data-state=hidden]").forEach((button) =>
    button.addEventListener("click", () => {
      showHidden = !showHidden;
      update();
    }),
  );
  document.querySelectorAll("[data-state=selection]").forEach((button) =>
    button.addEventListener("click", () => {
      selected = !selected;
      update();
    }),
  );
  document.querySelectorAll("[data-state=narrow]").forEach((button) =>
    button.addEventListener("click", () => {
      root.classList.toggle("narrow");
      button.setAttribute(
        "aria-pressed",
        String(root.classList.contains("narrow")),
      );
    }),
  );
  document.querySelectorAll("[data-dismiss]").forEach((button) =>
    button.addEventListener("click", () => {
      const target = document.querySelector(button.dataset.dismiss);
      target?.setAttribute("hidden", "");
      button.focus();
    }),
  );
  update();
}

document.addEventListener("DOMContentLoaded", setupDemo);
