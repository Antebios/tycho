import type { TextViewport } from "@comparecraft/embedded";
import type { FilePair } from "../mainview/utils/comparisonActions";
import type { ComparisonMode, HexAlign, TableSettings, VisualComparison, VisualComparisonRequest } from "./tauri.types";

export type ComparisonOutcome =
  | { kind: "loading" }
  | VisualComparison
  | { kind: "quick"; message: string }
  | { kind: "error"; message: string; invalidKeys?: boolean };

export type ViewerPaths = FilePair | readonly [string];

export interface WorkbenchState {
  selected: number;
  tabs: { names: string[]; kind: string; name?: string }[];
}

export interface ComparisonSnapshot {
  workbench?: WorkbenchState;
  paths: ViewerPaths;
  rules: VisualComparisonRequest["rules"];
  mode: ComparisonMode;
  align: HexAlign;
  table: TableSettings;
  outcome: ComparisonOutcome;
  position?: TextViewport | null;
  colors?: Record<string, string>;
}

export type ComparisonAction =
  | { kind: "selectTab"; index: number; position: TextViewport | null }
  | { kind: "child"; mode: ComparisonMode; position: TextViewport | null }
  | { kind: "captured"; position: TextViewport | null }
  | { kind: "files" }
  | { kind: "compareAs"; mode: ComparisonMode }
  | { kind: "alignment"; align: HexAlign }
  | { kind: "tableOptions"; options: TableSettings }
  | { kind: "ready" | "failed" | "close" | "help" | "strict" | "standard" | "reload" | "swap" | "quick" }
  | { kind: "dock"; position: TextViewport | null };
