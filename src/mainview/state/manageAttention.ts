import { computeManageAttention, type ManageAttention } from "../utils/manageAttentionHelpers";
import { extensionStore } from "./extensionStore";
import { iconThemeStore } from "./iconThemeStore";
import { packagedLuaStore } from "./packagedLuaStore";
import { personalLuaStore } from "./personalLuaStore";

/** Live reasons for the Manage gear's needs-action dot (Alpha UX R21). Reactive. */
export function manageAttention(): ManageAttention {
  const personal = personalLuaStore.status();
  return computeManageAttention({
    personalLuaNeedsApproval: personal.enabled && personal.approvalRequired,
    packagedLuaNeedingApproval: packagedLuaStore
      .plugins()
      .filter((plugin) => plugin.enabled && plugin.approvalRequired).length,
    extensionError: extensionStore.state.error,
    iconThemeError: iconThemeStore.state.error,
  });
}
