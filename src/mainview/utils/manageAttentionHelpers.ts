/**
 * Why the Manage gear shows its needs-action dot (Alpha UX R21). Only states
 * that need the user to act count; informational events never set the dot.
 */
export interface ManageAttentionInput {
  personalLuaNeedsApproval: boolean;
  packagedLuaNeedingApproval: number;
  extensionError: string | null;
  iconThemeError: string | null;
}

/** Explanations keyed by the Manage menu item that resolves them. */
export type ManageAttention = Partial<Record<"extensions" | "themes", string>>;

export function computeManageAttention(input: ManageAttentionInput): ManageAttention {
  const extensions: string[] = [];
  if (input.personalLuaNeedsApproval) {
    extensions.push("Your personal Lua script is waiting for capability approval.");
  }
  if (input.packagedLuaNeedingApproval > 0) {
    const count = input.packagedLuaNeedingApproval;
    extensions.push(
      `${count} Lua ${count === 1 ? "package is" : "packages are"} waiting for capability approval.`,
    );
  }
  if (input.extensionError) extensions.push("Installed extensions could not be loaded.");

  const attention: ManageAttention = {};
  if (extensions.length > 0) attention.extensions = extensions.join(" ");
  if (input.iconThemeError) attention.themes = "An icon theme failed to load.";
  return attention;
}
