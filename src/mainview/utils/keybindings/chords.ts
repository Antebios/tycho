// Chord normalization for the keybinding service (ADR-030, Alpha UX R15).
// A chord is a canonical string such as "Ctrl+Shift+P", "Alt+Left", or "F5":
// modifiers in the order Ctrl, Shift, Alt, Meta, then one key name.

export type KeyPlatform = "windows" | "linux" | "macos";

export interface KeyEventLike {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
  getModifierState?: (key: string) => boolean;
}

const MODIFIERS = ["Ctrl", "Shift", "Alt", "Meta"] as const;
type Modifier = (typeof MODIFIERS)[number];

const MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "AltGraph",
  "Meta",
  "OS",
  "Super",
  "Hyper",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Fn",
  "FnLock",
  "Dead",
  "Process",
]);

/** Keys named by `KeyboardEvent.key`. */
const NAMED_KEYS: Record<string, string> = {
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Enter: "Enter",
  Escape: "Escape",
  Tab: "Tab",
  " ": "Space",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ContextMenu: "ContextMenu",
  BrowserBack: "BrowserBack",
  BrowserForward: "BrowserForward",
  BrowserRefresh: "BrowserRefresh",
  BrowserSearch: "BrowserSearch",
};

/** Punctuation matched by physical position, as VS Code and `Ctrl+`` do. */
const PUNCTUATION_CODES: Record<string, string> = {
  Backquote: "`",
  Backslash: "\\",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Minus: "-",
  Equal: "=",
};
const PUNCTUATION = new Set(Object.values(PUNCTUATION_CODES));

const NUMPAD_OPERATORS = new Set([
  "NumpadAdd",
  "NumpadSubtract",
  "NumpadMultiply",
  "NumpadDivide",
]);

/** Accepted spellings in chord strings, mapped to canonical key names. */
const KEY_ALIASES: Record<string, string> = {
  arrowup: "Up",
  up: "Up",
  arrowdown: "Down",
  down: "Down",
  arrowleft: "Left",
  left: "Left",
  arrowright: "Right",
  right: "Right",
  enter: "Enter",
  return: "Enter",
  escape: "Escape",
  esc: "Escape",
  tab: "Tab",
  space: "Space",
  backspace: "Backspace",
  delete: "Delete",
  del: "Delete",
  insert: "Insert",
  ins: "Insert",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pgup: "PageUp",
  pagedown: "PageDown",
  pgdn: "PageDown",
  contextmenu: "ContextMenu",
  backquote: "`",
  backslash: "\\",
  browserback: "BrowserBack",
  browserforward: "BrowserForward",
  browserrefresh: "BrowserRefresh",
  browsersearch: "BrowserSearch",
  numpadadd: "NumpadAdd",
  numpadsubtract: "NumpadSubtract",
  numpadmultiply: "NumpadMultiply",
  numpaddivide: "NumpadDivide",
  numpaddecimal: "NumpadDecimal",
};

const MODIFIER_ALIASES: Record<string, Modifier | "Mod"> = {
  ctrl: "Ctrl",
  control: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  option: "Alt",
  opt: "Alt",
  meta: "Meta",
  cmd: "Meta",
  command: "Meta",
  win: "Meta",
  super: "Meta",
  mod: "Mod",
};

function canonicalKey(name: string): string | null {
  if (/^[a-z]$/i.test(name)) return name.toUpperCase();
  if (/^[0-9]$/.test(name)) return name;
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(name)) return name.toUpperCase();
  if (/^numpad[0-9]$/i.test(name)) return `Numpad${name.slice(6)}`;
  if (PUNCTUATION.has(name)) return name;
  return KEY_ALIASES[name.toLowerCase()] ?? null;
}

function joinChord(modifiers: Iterable<Modifier>, key: string): string {
  const set = new Set(modifiers);
  return [...MODIFIERS.filter((modifier) => set.has(modifier)), key].join("+");
}

/**
 * Parses a chord string ("Mod+Shift+P", "ctrl+`", "Alt+ArrowUp") into its
 * canonical form, or `null` when it is not a valid single chord. `Mod` is
 * `Meta` on macOS and `Ctrl` elsewhere.
 */
export function normalizeChord(text: string, platform: KeyPlatform): string | null {
  const parts = text.trim().split("+");
  if (parts.some((part) => part.trim() === "")) return null;
  const keyPart = parts.pop()!.trim();
  const modifiers = new Set<Modifier>();
  for (const raw of parts) {
    const modifier = MODIFIER_ALIASES[raw.trim().toLowerCase()];
    if (!modifier) return null;
    modifiers.add(modifier === "Mod" ? (platform === "macos" ? "Meta" : "Ctrl") : modifier);
  }
  const key = canonicalKey(keyPart);
  return key ? joinChord(modifiers, key) : null;
}

function keyNameFromEvent(event: KeyEventLike): string | null {
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(event.key)) return event.key;
  if (event.code === "NumpadEnter") return "Enter";
  if (NUMPAD_OPERATORS.has(event.code)) return event.code;
  // Numpad digits count only with Num Lock on; otherwise they are arrows.
  if (/^Numpad[0-9]$/.test(event.code) && /^[0-9]$/.test(event.key)) return event.code;
  if (event.code === "NumpadDecimal" && /^[.,]$/.test(event.key)) return "NumpadDecimal";
  const named = NAMED_KEYS[event.key];
  if (named) return named;
  // Letters follow the layout, so Ctrl+C is the key labeled C.
  if (/^[a-z]$/i.test(event.key)) return event.key.toUpperCase();
  // Digits and punctuation follow the physical key on every layout.
  if (/^Digit[0-9]$/.test(event.code)) return event.code.slice(5);
  const punctuation = PUNCTUATION_CODES[event.code];
  if (punctuation) return punctuation;
  // Non-Latin layouts fall back to the physical letter.
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3);
  return null;
}

function isCharacterKey(keyName: string): boolean {
  return /^[A-Z0-9]$/.test(keyName) || PUNCTUATION.has(keyName);
}

/**
 * The canonical chord for a keydown, or `null` when the service must ignore
 * it: modifier-only presses, IME composition, AltGr characters, and keys it
 * cannot name.
 */
export function chordFromEvent(event: KeyEventLike): string | null {
  if (event.isComposing || event.keyCode === 229) return null;
  if (MODIFIER_KEYS.has(event.key)) return null;
  const key = keyNameFromEvent(event);
  if (!key) return null;
  // Windows reports AltGr as Ctrl+Alt; its characters must reach text fields.
  if (event.getModifierState?.("AltGraph") && isCharacterKey(key)) return null;
  const modifiers: Modifier[] = [];
  if (event.ctrlKey) modifiers.push("Ctrl");
  if (event.shiftKey) modifiers.push("Shift");
  if (event.altKey) modifiers.push("Alt");
  if (event.metaKey) modifiers.push("Meta");
  return joinChord(modifiers, key);
}

const DISPLAY_KEYS: Record<string, string> = {
  NumpadAdd: "Num +",
  NumpadSubtract: "Num -",
  NumpadMultiply: "Num *",
  NumpadDivide: "Num /",
  NumpadDecimal: "Num .",
};

/** The label menus and tooltips show for a canonical chord. */
export function formatChord(chord: string, platform: KeyPlatform): string {
  const parts = chord.split("+");
  const key = parts.pop() ?? "";
  const names: Record<Modifier, string> = {
    Ctrl: "Ctrl",
    Shift: "Shift",
    Alt: platform === "macos" ? "Option" : "Alt",
    Meta: platform === "macos" ? "Cmd" : platform === "windows" ? "Win" : "Super",
  };
  // macOS lists Cmd first, as its menus do.
  const order: readonly Modifier[] =
    platform === "macos" ? ["Meta", "Ctrl", "Shift", "Alt"] : MODIFIERS;
  const present = new Set(parts);
  const keyLabel =
    DISPLAY_KEYS[key] ?? (/^Numpad[0-9]$/.test(key) ? `Num ${key.slice(6)}` : key);
  const modifierLabels = order
    .filter((modifier) => present.has(modifier))
    .map((modifier) => names[modifier]);
  return [...modifierLabels, keyLabel].join("+");
}

/** Best-effort platform detection for the running webview. */
export function detectKeyPlatform(): KeyPlatform {
  const source =
    typeof navigator === "undefined"
      ? ""
      : `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`.toLowerCase();
  if (source.includes("mac")) return "macos";
  if (source.includes("win")) return "windows";
  return "linux";
}
