import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, show, dismiss } = vi.hoisted(() => ({
  invoke: vi.fn(),
  show: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../../src/mainview/state/toastStore", () => ({
  toastStore: { show, dismiss },
}));

import { runLuaCommand } from "../../src/mainview/utils/luaCommandInvocations";

beforeEach(() => {
  invoke.mockReset();
  show.mockReset();
  dismiss.mockReset();
  show.mockReturnValueOnce("running-toast").mockReturnValue("result-toast");
  vi.spyOn(crypto, "randomUUID").mockReturnValue(
    "11111111-1111-4111-8111-111111111111",
  );
});

describe("Lua command invocations", () => {
  it("uses one invocation ID for execution and cancellation", async () => {
    let finishInvocation: () => void;
    invoke.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishInvocation = resolve;
        }),
    );
    const running = runLuaCommand(
      "invoke_personal_lua_command",
      { contributionId: "personal.process" },
      "Process",
    );
    const runningToast = show.mock.calls[0][0];

    runningToast.action.onAction();
    expect(invoke).toHaveBeenNthCalledWith(1, "invoke_personal_lua_command", {
      contributionId: "personal.process",
      invocationId: "11111111-1111-4111-8111-111111111111",
    });
    expect(invoke).toHaveBeenNthCalledWith(2, "cancel_lua_process_invocation", {
      invocationId: "11111111-1111-4111-8111-111111111111",
    });

    finishInvocation!();
    await running;
    expect(dismiss).toHaveBeenCalledWith("running-toast");
    expect(show).toHaveBeenLastCalledWith({
      message: "Process cancelled.",
      variant: "warning",
    });
  });
});
