# Development Tools & Dependencies

## Overview

This document specifies the development environment, build tools, testing framework, linting, and npm dependencies for the Tycho File Manager project.

---

## Development Tools

### Build & Runtime

- **Electrobun** — Desktop app framework (already installed)
- **Bun** — JavaScript runtime and package manager (faster than npm/yarn)
  - Used for test runner, bundling, and task execution
  - Native TypeScript support without compilation step
- **Vite** — Frontend build tool (config available at `vite.config.ts`)
  - HMR (Hot Module Replacement) for development
  - Optimized production builds
  - Plugin ecosystem for SolidJS integration

### Type Checking & Linting

- **TypeScript** `~5.3` — Static type checking
  - Config: `tsconfig.json` (already present)
  - Strict mode enabled for safety
- **ESLint** — Code quality and style enforcement
  - Rules: no unused variables, consistent naming, import ordering
  - Recommended presets: `eslint-config-solid`, `@typescript-eslint`
- **Prettier** — Code formatter (opinionated, zero-config)
  - Auto-format on save in VS Code
  - Integrates with ESLint to avoid conflicts

### Testing

- **Vitest** — Unit and component testing (Vite-native)
  - Fast feedback loop, watch mode
  - SolidJS component testing via `solid-testing-library`
  - Coverage reports with `vitest/coverage`
- **@testing-library/solid** — DOM testing utilities for SolidJS components
- **Happy DOM** or **jsdom** — Lightweight DOM simulation for tests

### Development Server

- **Vite dev server** (built-in)
  - Auto-reload on file changes
  - Native ESM module serving
  - Fast cold start with esbuild

---

## Recommended npm Dependencies

### Core Framework

```json
{
  "solid-js": "^1.8.0",
  "solid-router": "^0.14.0",
  "electrobun": "latest"
}
```

### Styling & Component Library

```json
{
  "lucide-solid": "^1.0.0",
  "solidui-cli": "^0.7.2",
  "solid-split": "^0.0.3",
  "@zag-js/solid": "latest",
  "@zag-js/tree-view": "latest",
  "tailwindcss": "^4.2.2",
}
```

### Tree Explorer UI (Side Panel)

```json
{
  "@zag-js/solid": "latest",
  "@zag-js/tree-view": "latest"
}
```

`@zag-js/tree-view` + `@zag-js/solid` provide an accessible, headless tree model that works well with SolidJS and can be styled to match the VS Code-like shell.

Cross-platform behavior (Windows, Linux, macOS) should be handled in the filesystem/data layer (`fs`, `chokidar`, `normalize-path`) while the tree package handles interaction/state rendering.

> Use Solid's built-in `createStore` + context API for most state; `nanoevents` for plugin communication; `zustand` optional for complex global state.

### File System & OS Integration

```json
{
  "chokidar": "^3.5.0",
  "fs-extra": "^11.2.0",
  "path": "^0",
  "normalize-path": "^3.0.0"
}
```

### Search & Query

```json
{
  "ripgrep-js": "^0.1.0",
  "fuse.js": "^7.0.0"
}
```

> `ripgrep-js` for fast file search; `fuse.js` for in-memory fuzzy search (file filtering, command palette).

### Git Integration

```json
{
  "simple-git": "^3.20.0",
  "isomorphic-git": "^1.25.0"
}
```

> `simple-git` for Node-based Git operations; `isomorphic-git` for cross-platform Git logic.

### Database & Persistence

```json
{
  "better-sqlite3": "^9.2.0",
  "zod": "^3.22.0"
}
```

> `better-sqlite3` for workspace indexing and settings (optional); `zod` for schema validation on workspace/plugin configs.

### Utilities

```json
{
  "uuid": "^9.0.0",
  "lodash-es": "^4.17.0",
  "date-fns": "^3.0.0"
}
```

### Development Dependencies

```json
{
  "typescript": "^5.3.0",
  "solid-testing-library": "^0.8.0",
  "vitest": "^1.0.0",
  "@vitest/ui": "^1.0.0",
  "eslint": "^8.54.0",
  "eslint-plugin-solid": "^0.13.0",
  "@typescript-eslint/eslint-plugin": "^6.13.0",
  "@typescript-eslint/parser": "^6.13.0",
  "prettier": "^3.1.0",
  "vite": "^5.0.0",
  "solid-js": "^1.8.0"
}
```

---

## Configuration Files

### `tailwind.config.js`

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./node_modules/shadcn-solid/**/*.{js,ts}",
  ],
  theme: {
    extend: {
      colors: {
        // Custom brand palette aligned with "modern, powerful feel"
        "primary-container": "rgb(173, 198, 255)",
        "on-primary": "rgb(0, 24, 101)",
        "secondary-container": "rgb(207, 207, 231)",
        "on-secondary": "rgb(23, 0, 74)",
        "tertiary-container": "rgb(234, 182, 216)",
        "on-tertiary": "rgb(76, 0, 53)",
        "surface-dim": "rgb(11, 19, 38)",
        surface: "rgb(19, 27, 46)",
        "surface-bright": "rgb(61, 72, 100)",
        outline: "rgb(148, 159, 180)",
        "outline-variant": "rgb(119, 130, 150)",
      },
      fontFamily: {
        body: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      spacing: {
        0.5: "0.125rem", // Fine-grained spacing for high-density UI
      },
    },
  },
  plugins: [require("@tailwindcss/forms"), require("@tailwindcss/typography")],
};
```

### `.eslintrc.json`

```json
{
  "parser": "@typescript-eslint/parser",
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:solid/typescript"
  ],
  "env": {
    "browser": true,
    "node": true,
    "es2022": true
  },
  "rules": {
    "no-unused-vars": "off",
    "@typescript-eslint/no-unused-vars": [
      "warn",
      { "argsIgnorePattern": "^_" }
    ],
    "solid/reactivity": "warn",
    "solid/no-destructure": "warn"
  }
}
```

### `.prettierrc.json`

```json
{
  "semi": true,
  "singleQuote": false,
  "tabWidth": 2,
  "useTabs": false,
  "trailingComma": "es5",
  "printWidth": 100,
  "arrowParens": "always",
  "bracketSpacing": true,
  "endOfLine": "lf"
}
```

### `vitest.config.ts`

```typescript
import { defineConfig } from "vitest/config";
import solid from "vite-plugin-solid";

export default defineConfig({
  plugins: [solid()],
  test: {
    globals: true,
    environment: "jsdom", // or 'happy-dom' for lighter setup
    setupFiles: [],
    coverage: {
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "src/**/*.spec.ts"],
    },
  },
});
```

---

## Development Workflow

### Scripts in `package.json`

```json
{
  "scripts": {
    "dev": "electrobun dev",
    "build": "vite build",
    "preview": "vite preview",
    "type-check": "tsc --noEmit",
    "lint": "eslint src --max-warnings 0",
    "lint:fix": "eslint src --fix",
    "format": "prettier --write 'src/**/*.{ts,tsx,css,json,md}'",
    "test": "vitest",
    "test:ui": "vitest --ui",
    "test:coverage": "vitest --coverage",
    "clean": "rm -rf dist build node_modules"
  }
}
```

### Pre-commit Hook (optional)

Use `husky` + `lint-staged` to enforce checks before committing:

```bash
npm install husky lint-staged --save-dev
npx husky install
```

`.husky/pre-commit`:

```bash
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"
npx lint-staged
```

`package.json`:

```json
{
  "lint-staged": {
    "src/**/*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "src/**/*.css": ["prettier --write"]
  }
}
```

---

## VS Code Extensions (Recommended)

- **Solid** (`webstorm-community.solid`)
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **Prettier** (`esbenp.prettier-vscode`)
- **ESLint** (`dbaeumer.vscode-eslint`)
- **TypeScript Vue Plugin** (if using TS strict mode)
- **GitLens** (`eamodio.gitlens`)

---

## Module Resolution & Alias Paths

Update `tsconfig.json`:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@components/*": ["src/components/*"],
      "@stores/*": ["src/state/*"],
      "@plugins/*": ["src/plugins/*"],
      "@util/*": ["src/util/*"]
    }
  }
}
```

And in `vite.config.ts`:

```typescript
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import path from "path";

export default defineConfig({
  plugins: [solid()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@components": path.resolve(__dirname, "./src/components"),
      "@stores": path.resolve(__dirname, "./src/state"),
      "@plugins": path.resolve(__dirname, "./src/plugins"),
      "@util": path.resolve(__dirname, "./src/util"),
    },
  },
});
```

---

## Performance Optimizations

### Tree-shaking & Code Splitting

- Vite automatically tree-shakes unused exports
- Use dynamic imports for lazy-loaded plugin views:
  ```typescript
  const GitLensView = lazy(() => import("@/plugins/gitlens/view"));
  ```

### Bundle Analysis

Add `vite-plugin-visualizer`:

```bash
npm install -D vite-plugin-visualizer
```

```typescript
import { visualizer } from "vite-plugin-visualizer";

export default defineConfig({
  plugins: [visualizer()],
});
```

---

## Recommended Folder Structure for Assets

```
src/
├── assets/
│   ├── icons/          # Material Symbols or custom SVG icons
│   ├── colors.css      # Tailwind custom properties
│   └── fonts/          # Inter, JetBrains Mono (if local)
├── components/         # Reusable UI components
├── plugins/            # Plugin system + built-in plugins
├── state/              # Stores, services, context
├── mainview/           # App shell, layout
├── bun/                # Backend/Electron-side logic
└── util/               # Helpers, validators, constants
```

---

## Context for AI Assistant

- **Build**: Vite + Solid + Electrobun
- **Styling**: Tailwind + shadcn-solid
- **Testing**: Vitest + Solid Testing Library
- **Quality**: TypeScript, ESLint, Prettier
- **Persistence**: better-sqlite3 for workspaces; Zod for validation
- **Git/Search**: simple-git, ripgrep-js, fuse.js

Reference this document when scaffolding components, services, or plugins to ensure consistency with the chosen toolchain.
