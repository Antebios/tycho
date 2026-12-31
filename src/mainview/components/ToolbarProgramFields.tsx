import { For, Show, createMemo, createSignal, createUniqueId, onCleanup, type JSX } from "solid-js";
import type { ToolbarSurface } from "../../types/tauri.types";
import { workspaceStore } from "../state/workspaceStore";
import { insertLuaSnippet } from "../utils/luaEditorHelpers";
import {
  MAIN_TOOLBAR_TEMPLATE_VARIABLES,
  SPLIT_TEMPLATE_VARIABLES,
  previewMainToolbarTemplate,
  usesSplitVariables,
  type MainToolbarAction,
  type MainToolbarButtonItem,
  type MainToolbarLaunchMode,
} from "../utils/mainToolbarConfigHelpers";
import { isTauriRuntime } from "../utils/tauri";
import {
  approveToolbarExecutable,
  currentToolbarPlatform,
  executableForCurrentPlatform,
  previewToolbarExecutable,
  toolbarExecutableApproved,
  type ToolbarPlatform,
  type ToolbarProgramPreview,
} from "../utils/toolbarExecutableActions";
import { titles } from "../utils/toolbarLayout";
import { ProductIcon } from "./ProductIcon";
import { Select } from "./Select";

type Program = Extract<MainToolbarAction, { kind: "executable" }>;
interface ProgramProps {
  itemId: string;
  surface: ToolbarSurface;
  slot: string;
  action: Program;
  saved: boolean;
  onChange: (action: Program) => void;
  onStatusChange: (message: string) => void;
}

const platforms = { linux: "Linux", windows: "Windows", macos: "macOS" };

export function ToolbarPathField(props: {
  label: string;
  value: string;
  directory: boolean;
  inputRef?: (input: HTMLInputElement) => void;
  onChange: (path: string) => void;
  onStatusChange: (message: string) => void;
}): JSX.Element {
  let disposed = false;
  onCleanup(() => {
    disposed = true;
  });
  const browse = async () => {
    if (!isTauriRuntime()) return;
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      if (disposed) return;
      const selected = await open({
        multiple: false,
        directory: props.directory,
        title: `Choose ${props.label}`,
      });
      if (!disposed && typeof selected === "string") props.onChange(selected);
    } catch {
      if (!disposed) props.onStatusChange(`Could not browse for ${props.label}.`);
    }
  };
  return (
    <div class="settings-toolbar-executable-row">
      <label class="settings-dialog-field">
        <span>{props.label}</span>
        <input
          ref={(input) => props.inputRef?.(input)}
          aria-label={props.label}
          value={props.value}
          onInput={(event) => props.onChange(event.currentTarget.value)}
        />
      </label>
      <button
        type="button"
        class="settings-dialog-secondary-button"
        aria-label={`Browse for ${props.label}`}
        disabled={!isTauriRuntime()}
        onClick={() => void browse()}
      >
        <ProductIcon icon="folder-opened" /> Browse
      </button>
    </div>
  );
}

function ProgramApproval(props: ProgramProps): JSX.Element {
  const path = () => executableForCurrentPlatform(props.action.executables);
  const target = createMemo(() => {
    const executable = path();
    if (!props.saved || !executable || !isTauriRuntime()) return null;
    return {
      executable,
      itemId: props.itemId,
      profile: workspaceStore.getActiveProfileName() ?? "Default",
      options: { surface: props.surface, slot: props.slot, launch: props.action.launch ?? "contained" },
    };
  });
  return (
    <div class="settings-toolbar-approval-notice">
      <ProductIcon icon="shield" />
      <div>
        <strong>Local approval required before first run</strong>
        <span>
          Approval is remembered for this profile, toolbar, button, gesture, launch mode and program.
        </span>
        <Show
          when={target()}
          keyed
          fallback={
            <span>
              {!path()
                ? `No ${platforms[currentToolbarPlatform()]} executable mapped.`
                : !isTauriRuntime()
                  ? "Approval requires the desktop app."
                  : "Apply changes before reviewing this program."}
            </span>
          }
        >
          {(review) => {
            const { itemId, executable, options } = review;
            const [status, setStatus] = createSignal("Checking approval…");
            const [reviewing, setReviewing] = createSignal(false);
            const [busy, setBusy] = createSignal(false);
            const [error, setError] = createSignal("");
            void toolbarExecutableApproved(itemId, executable, options)
              .then((approved) => setStatus(approved ? "Approved" : "Needs approval"))
              .catch((reason) => {
                setStatus("Cannot check approval");
                setError(String(reason));
              });
            const approve = async () => {
              if (target() !== review || !reviewing() || busy()) return;
              setBusy(true);
              setError("");
              try {
                await approveToolbarExecutable(itemId, executable, options);
                setStatus("Approved");
                setReviewing(false);
              } catch (reason) {
                setError(`Approval failed: ${String(reason)}`);
              } finally {
                setBusy(false);
              }
            };
            return (
              <>
                <strong role="status">{status()}</strong>
                <Show when={status() === "Needs approval" && !reviewing()}>
                  <button
                    type="button"
                    class="settings-dialog-secondary-button"
                    onClick={() => setReviewing(true)}
                  >
                    Review
                  </button>
                </Show>
                <Show when={reviewing()}>
                  <span>
                    {review.profile} · {titles[options.surface]} · {itemId} · {options.slot} ·{" "}
                    {options.launch}
                  </span>
                  <code>{executable}</code>
                  <span>Only approve a program you trust. Approval does not run it.</span>
                  <button
                    type="button"
                    class="settings-dialog-secondary-button"
                    disabled={busy()}
                    onClick={() => void approve()}
                  >
                    Approve
                  </button>
                </Show>
                <Show when={error()}>
                  <span class="settings-toolbar-error" role="alert">
                    {error()}
                  </span>
                </Show>
              </>
            );
          }}
        </Show>
      </div>
    </div>
  );
}

function ArgumentsPreview(props: { executable?: string | null; argv: string[]; cwd: string | null }): JSX.Element {
  return (
    <div class="toolbar-argument-preview">
      <code>argv[0]: {props.executable || "[missing program]"}</code>
      <For each={props.argv}>
        {(argument, index) => (
          <code>
            argv[{index() + 1}]: {argument || '""'}
          </code>
        )}
      </For>
      <code>cwd: {props.cwd || "(inherited)"}</code>
    </div>
  );
}

function SampleArguments(props: { action: Program; slot: string }): JSX.Element {
  const [split, setSplit] = createSignal(true);
  const [selection, setSelection] = createSignal(true);
  const preview = createMemo(() => {
    const sample = (name: string) => previewMainToolbarTemplate(`\${${name}}`, currentToolbarPlatform());
    const names = selection() ? ["example.txt", "notes.md"] : [];
    const paths = names.map((name) => sample("selectedPath").replace("example.txt", name));
    const other = names.map((name) => sample("otherSelectedPath").replace("example.txt", name));
    const lists: Record<string, string[]> = {
      selectedNames: names,
      selectedPaths: paths,
      leftSelectedPaths: paths,
      rightSelectedPaths: other,
      otherSelectedPaths: other,
      modifierKeys: props.slot.split("+").slice(1),
    };
    const scalar = (value: string) =>
      value.replace(
        /\$\$\{|\$\{([A-Za-z]+)(?::-([^}]*))?\}/g,
        (expression: string, name: string, fallback?: string) => {
          if (expression === "$${") return "${";
          if (name === "selectionCount") return String(names.length);
          if (
            (!split() && (name === "targetPath" || SPLIT_TEMPLATE_VARIABLES.has(name))) ||
            (!selection() && ["selectedPath", "selectedName", "otherSelectedPath"].includes(name))
          ) {
            return fallback ?? `[missing ${name}]`;
          }
          return sample(name);
        },
      );
    const argv = props.action.arguments.flatMap((value) => {
      const name = /^\$\{([A-Za-z]+)\}$/.exec(value)?.[1];
      if (!name || !Object.hasOwnProperty.call(lists, name)) return [scalar(value)];
      if (!split() && SPLIT_TEMPLATE_VARIABLES.has(name)) return [`[missing ${name}]`];
      return lists[name];
    });
    return {
      argv,
      cwd: props.action.workingDirectory ? scalar(props.action.workingDirectory) : "(inherited)",
    };
  });
  return (
    <>
      <strong>Template preview · sample values (web only)</strong>
      <span>Use the desktop app to preview the focused pane or run a test.</span>
      <label class="settings-dialog-checkbox">
        <input
          type="checkbox"
          checked={selection()}
          onChange={(event) => setSelection(event.currentTarget.checked)}
        />
        Two selected files
      </label>
      <label class="settings-dialog-checkbox">
        <input
          type="checkbox"
          checked={split()}
          onChange={(event) => setSplit(event.currentTarget.checked)}
        />
        Split view
      </label>
      <Show when={usesSplitVariables(props.action)}>
        <p class="settings-dialog-hint">Two-pane variables require split view to run.</p>
      </Show>
      <ArgumentsPreview
        executable={executableForCurrentPlatform(props.action.executables)}
        argv={preview().argv}
        cwd={preview().cwd}
      />
    </>
  );
}

export function ProgramTest(props: {
  item: MainToolbarButtonItem;
  action: Program;
  surface: ToolbarSurface;
  slot: string;
}): JSX.Element {
  if (!isTauriRuntime()) return <SampleArguments action={props.action} slot={props.slot} />;
  const [preview, setPreview] = createSignal<ToolbarProgramPreview>();
  const [error, setError] = createSignal("");
  const [started, setStarted] = createSignal(false);
  const fail = (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason));
  void previewToolbarExecutable(props.item, props.surface, props.slot).then(setPreview).catch(fail);
  return (
    <>
      <Show when={preview()} keyed fallback={!error() && <span role="status">Expanding arguments…</span>}>
        {(result) => (
          <>
            <span>Focused pane: {result.context.activePath} · {props.action.launch ?? "contained"}</span>
            <ArgumentsPreview
              executable={result.executable ?? executableForCurrentPlatform(props.action.executables)}
              argv={result.arguments}
              cwd={result.workingDirectory}
            />
            <Show when={result.blocked}>
              <span>{result.blocked}</span>
            </Show>
            <Show when={result.run && !started()}>
              <button
                type="button"
                class="settings-dialog-secondary-button"
                onClick={() => {
                  setStarted(true);
                  void result.run?.().catch(fail);
                }}
              >
                Run test
              </button>
            </Show>
          </>
        )}
      </Show>
      <Show when={error()}>
        <span class="settings-toolbar-error" role="alert">{error()}</span>
      </Show>
    </>
  );
}

export function ToolbarProgramFields(props: ProgramProps): JSX.Element {
  const platform = currentToolbarPlatform();
  const argumentsId = createUniqueId();
  let argumentsRef: HTMLTextAreaElement | undefined;
  let directoryRef: HTMLInputElement | undefined;
  const setArguments = (text: string) =>
    props.onChange({ ...props.action, arguments: text ? text.split("\n") : [] });
  const setDirectory = (text: string) => props.onChange({ ...props.action, workingDirectory: text || null });
  const insert = (variable: (typeof MAIN_TOOLBAR_TEMPLATE_VARIABLES)[number], directory: boolean) => {
    const input = directory ? directoryRef : argumentsRef;
    if (!input) return;
    const expression = `\${${variable.name}}`;
    const { value, selectionStart, selectionEnd } = input;
    const start = selectionStart ?? value.length;
    let result;
    if (variable.cardinality === "list") {
      const end = value.indexOf("\n", start);
      const offset = end < 0 ? value.length : end;
      const prefix = offset > 0 && value[offset - 1] !== "\n" ? "\n" : "";
      result = insertLuaSnippet(value, offset, offset, prefix + expression);
    } else {
      result = insertLuaSnippet(value, start, selectionEnd ?? start, expression);
    }
    if (directory) setDirectory(result.value);
    else setArguments(result.value);
    queueMicrotask(() => {
      input.focus();
      input.setSelectionRange(result.caret, result.caret);
    });
  };
  const variables = (directory: boolean) => (
    <div
      class="settings-toolbar-template-variables"
      aria-label={`${directory ? "Working directory" : "Argument"} template variables`}
    >
      <For each={MAIN_TOOLBAR_TEMPLATE_VARIABLES.filter((variable) => !directory || variable.path)}>
        {(variable) => (
          <button
            type="button"
            class="settings-toolbar-lua-variable-chip settings-toolbar-template-variable"
            title={variable.description}
            onClick={() => insert(variable, directory)}
          >
            <ProductIcon icon="add" />
            {variable.name === "selectedPaths"
              ? "Selected files "
              : variable.name === "activePath"
                ? "Active folder "
                : ""}
            {`\${${variable.name}}`}
          </button>
        )}
      </For>
    </div>
  );
  const executable = (os: ToolbarPlatform) => (
    <ToolbarPathField
      label={`${platforms[os]} executable`}
      directory={false}
      value={props.action.executables[os] ?? ""}
      onChange={(value) => {
        const executables = { ...props.action.executables };
        if (value) executables[os] = value;
        else delete executables[os];
        props.onChange({ ...props.action, executables });
      }}
      onStatusChange={props.onStatusChange}
    />
  );
  return (
    <>
      {executable(platform)}
      <details>
        <summary>Other platforms</summary>
        <For each={Object.keys(platforms) as ToolbarPlatform[]}>
          {(os) => os !== platform && executable(os)}
        </For>
      </details>
      <label class="settings-dialog-field">
        <span>Launch</span>
        <Select
          ariaLabel="Executable launch mode"
          value={props.action.launch ?? "contained"}
          options={[
            { value: "contained", label: "Wait for exit" },
            { value: "detached", label: "Open and keep running" },
          ]}
          onChange={(value) => props.onChange({ ...props.action, launch: value as MainToolbarLaunchMode })}
        />
      </label>
      <p class="settings-dialog-hint">
        {props.action.launch === "detached"
          ? "Detached: Tycho cannot cancel the program after launch."
          : "Contained: cancel from Tycho or wait up to 30 seconds before timeout."}
      </p>
      <ProgramApproval {...props} />
      <div class="settings-dialog-field">
        <label for={argumentsId}>Arguments, one per line</label>
        <textarea
          id={argumentsId}
          ref={argumentsRef}
          value={props.action.arguments.join("\n")}
          onInput={(event) => setArguments(event.currentTarget.value)}
        />
        <p class="settings-dialog-hint">
          No shell quoting. Lists such as {"${selectedPaths}"} take a full line and add one argument per item.
          For a missing scalar, use a fallback such as {"${selectedName:-untitled}"}.
        </p>
        {variables(false)}
      </div>
      <ToolbarPathField
        label="Working directory"
        inputRef={(input) => {
          directoryRef = input;
        }}
        value={props.action.workingDirectory ?? ""}
        directory
        onChange={setDirectory}
        onStatusChange={props.onStatusChange}
      />
      {variables(true)}
    </>
  );
}
