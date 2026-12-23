/// <reference types="vite/client" />

declare module "@comparecraft/embedded" {
  export function comparisonReport(input: {
    source: import("./types/tauri.types").VisualComparison;
    labels: readonly string[];
    rules: string;
    keys: readonly number[];
  }, details: boolean): string | null;
  export function comparisonTitle(names: string[], fallback: string): string;
  export function SessionList<T>(props: {
    items: readonly T[];
    empty: string;
    children: (item: T) => import("solid-js").JSX.Element;
  }): import("solid-js").JSX.Element;
  export function WorkbenchTabs(props: {
    tabs: readonly { title: string; kind: string }[];
    active: number;
    select: (index: number) => void;
    disabled?: boolean;
  }): import("solid-js").JSX.Element;
  type Side = { label: string; lines: readonly string[]; description?: string };
  export interface TextViewport {
    difference: number;
    top: number;
    left: number;
    right: number;
  }
  export function PatchViewer(props: {
    label: string;
    lines: readonly string[];
    initialViewport?: TextViewport;
    onReady?: (capture: () => TextViewport) => void;
  }): import("solid-js").JSX.Element;
  export function PictureComparisonView(props: {
    leftLabel: string;
    rightLabel: string;
    result: import("./types/tauri.types").PictureComparison;
  }): import("solid-js").JSX.Element;
  export function TextComparisonView(props: {
    diff: import("./types/tauri.types").TextComparison["diff"];
    left: Side;
    right: Side;
    initialViewport?: TextViewport;
    onReady?: (capture: () => TextViewport) => void;
  }): import("solid-js").JSX.Element;
  export function HexComparisonView(props: {
    alignment: import("./types/tauri.types").HexComparison["alignment"];
    left: { label: string; bytes: Uint8Array };
    right: { label: string; bytes: Uint8Array };
    initialViewport?: TextViewport;
    onReady?: (capture: () => TextViewport) => void;
  }): import("solid-js").JSX.Element;
  export function TableComparisonView(props: {
    data: import("./types/tauri.types").TableComparison["data"];
    leftLabel: string;
    rightLabel: string;
    rightHeader: string[];
    rightDelimiter: string;
    keys: readonly number[];
    onKeysChange: (keys: number[]) => void;
    initialViewport?: TextViewport;
    onReady?: (capture: () => TextViewport) => void;
  }): import("solid-js").JSX.Element;
}

declare const __TYCHO_BUILD_INFO__: Readonly<{
	version: string;
	commit: string;
	builtAt: string;
	target: string;
	profile: string;
}>;
