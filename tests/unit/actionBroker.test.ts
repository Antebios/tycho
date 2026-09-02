import { describe, expect, it } from "vitest";
import {
  buildActionMenuModel,
  ProviderRequestCoordinator,
  type ActionProvider,
} from "../../src/mainview/utils/actionBroker";
import type {
  ActionContext,
  ActionDescriptor,
} from "../../src/mainview/utils/actionProviderTypes";

const copyAction: ActionDescriptor = {
  id: "tycho.copy",
  providerId: "tycho",
  title: "Copy",
  kind: "command",
  enabled: true,
  pinEligible: false,
  rankEligible: false,
};

const renameAction: ActionDescriptor = {
  id: "tycho.rename",
  providerId: "tycho",
  title: "Rename",
  kind: "command",
  enabled: true,
  pinEligible: false,
  rankEligible: false,
};

const actionContext: ActionContext = {
  selectedPaths: ["C:\\example.txt"],
  containingDirectory: "C:\\",
  selectionKind: "files",
  contentTypes: ["text/plain"],
  surface: "context-menu",
  screenPosition: null,
  modifiers: { alt: false, control: false, meta: false, shift: false },
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function flushProviderUpdates(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createProvider(
  id: string,
  getActions: ActionProvider["getActions"],
): ActionProvider {
  return {
    capability: {
      id,
      label: id,
      available: true,
      supportedPresentations: ["inline"],
      defaultPresentation: "inline",
    },
    getActions,
  };
}

describe("buildActionMenuModel", () => {
  it("keeps immediate Tycho targets before asynchronous provider actions", () => {
    const model = buildActionMenuModel({
      tychoActions: [copyAction, renameAction],
      providerResults: [
        {
          providerId: "windows-shell",
          actions: [
            {
              id: "windows-shell.extract",
              providerId: "windows-shell",
              title: "Extract All...",
              kind: "command",
              enabled: true,
              pinEligible: true,
              rankEligible: true,
            },
          ],
        },
      ],
    });

    expect(model.map((action) => action.id)).toEqual([
      "tycho.copy",
      "tycho.rename",
      "windows-shell.extract",
    ]);
  });

  it("does not allow providers to replace a Tycho command", () => {
    const model = buildActionMenuModel({
      tychoActions: [copyAction],
      providerResults: [
        {
          providerId: "malformed-provider",
          actions: [{ ...copyAction, providerId: "malformed-provider", title: "Copy differently" }],
        },
      ],
    });

    expect(model).toHaveLength(1);
    expect(model[0]).toMatchObject({ providerId: "tycho", title: "Copy" });
  });

  it("publishes completed providers in registration order", async () => {
    const first = deferred<ActionDescriptor[]>();
    const second = deferred<ActionDescriptor[]>();
    const updates: string[][] = [];
    const coordinator = new ProviderRequestCoordinator();

    coordinator.request(
      actionContext,
      [
        createProvider("first", () => first.promise),
        createProvider("second", () => second.promise),
      ],
      (results) => updates.push(results.map((result) => result.providerId)),
    );

    second.resolve([{ ...copyAction, id: "second.copy", providerId: "second" }]);
    await flushProviderUpdates();
    first.resolve([{ ...copyAction, id: "first.copy", providerId: "first" }]);
    await flushProviderUpdates();

    expect(updates.at(-1)).toEqual(["first", "second"]);
  });

  it("drops results that resolve after cancellation", async () => {
    const pending = deferred<ActionDescriptor[]>();
    const updates: string[][] = [];
    const coordinator = new ProviderRequestCoordinator();
    const cancel = coordinator.request(
      actionContext,
      [createProvider("late", () => pending.promise)],
      (results) => updates.push(results.map((result) => result.providerId)),
    );

    cancel();
    pending.resolve([{ ...copyAction, id: "late.copy", providerId: "late" }]);
    await flushProviderUpdates();

    expect(updates).toEqual([[]]);
  });

  it("reuses a fresh provider result for the same action context", async () => {
    let calls = 0;
    const updates: string[][] = [];
    const coordinator = new ProviderRequestCoordinator();
    const provider = createProvider("cached", async () => {
      calls += 1;
      return [{ ...copyAction, id: "cached.copy", providerId: "cached" }];
    });

    coordinator.request(actionContext, [provider], (results) =>
      updates.push(results.map((result) => result.providerId)),
    );
    await flushProviderUpdates();
    coordinator.request(actionContext, [provider], (results) =>
      updates.push(results.map((result) => result.providerId)),
    );

    expect(calls).toBe(1);
    expect(updates.at(-1)).toEqual(["cached"]);
  });

  it("does not cache providers that issue one-time action descriptors", async () => {
    let calls = 0;
    const coordinator = new ProviderRequestCoordinator();
    const provider = {
      ...createProvider("one-shot", async () => {
        calls += 1;
        return [{ ...copyAction, id: "one-shot.copy", providerId: "one-shot" }];
      }),
      cacheTtlMs: 0,
    } satisfies ActionProvider;

    coordinator.request(actionContext, [provider], () => undefined);
    await flushProviderUpdates();
    coordinator.request(actionContext, [provider], () => undefined);
    await flushProviderUpdates();

    expect(calls).toBe(2);
  });

  it("publishes initial actions before asynchronous discovery completes", async () => {
    const resolved = deferred<ActionDescriptor[]>();
    const updates: string[][] = [];
    const coordinator = new ProviderRequestCoordinator();
    const provider = {
      ...createProvider("shell", () => resolved.promise),
      getInitialActions: () => [
        { ...copyAction, id: "shell.fallback", providerId: "shell" },
      ],
    } satisfies ActionProvider;

    coordinator.request(actionContext, [provider], (results) => {
      updates.push(results.flatMap((result) => result.actions.map((action) => action.id)));
    });
    expect(updates).toEqual([["shell.fallback"]]);

    resolved.resolve([{ ...copyAction, id: "shell.translated", providerId: "shell" }]);
    await flushProviderUpdates();

    expect(updates.at(-1)).toEqual(["shell.translated"]);
  });
});