import type {
  ActionContext,
  ActionDescriptor,
  ActionProviderCapability,
} from "./actionProviderTypes";

export interface ProviderActionResult {
  providerId: string;
  actions: ActionDescriptor[];
}

export interface ActionMenuModelInput {
  tychoActions: ActionDescriptor[];
  providerResults?: ProviderActionResult[];
}

export interface ActionProvider {
  capability: ActionProviderCapability;
  /** Actions that can be shown before asynchronous provider discovery ends. */
  getInitialActions?(context: ActionContext): ActionDescriptor[];
  /** Optional provider-specific limit for asynchronous menu discovery. */
  timeoutMs?: number;
  /** Set to zero for descriptors that contain one-time invocation tokens. */
  cacheTtlMs?: number;
  getActions(
    context: ActionContext,
    signal: AbortSignal,
  ): Promise<ActionDescriptor[]>;
}

export interface ProviderRequestCoordinatorOptions {
  timeoutMs?: number;
  cacheTtlMs?: number;
}

interface CachedProviderResult {
  expiresAt: number;
  actions: ActionDescriptor[];
}

const DEFAULT_PROVIDER_TIMEOUT_MS = 150;
const DEFAULT_PROVIDER_CACHE_TTL_MS = 5_000;

function getContextCacheKey(context: ActionContext): string {
  return JSON.stringify({
    selectedPaths: context.selectedPaths,
    containingDirectory: context.containingDirectory,
    selectionKind: context.selectionKind,
    contentTypes: context.contentTypes,
    surface: context.surface,
  });
}

async function getProviderActions(
  provider: ActionProvider,
  context: ActionContext,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<ActionDescriptor[] | null> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      provider.getActions(context, signal),
      new Promise<null>((resolve) => {
        timeoutId = setTimeout(resolve, provider.timeoutMs ?? timeoutMs, null);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

/**
 * Coordinates per-popup provider discovery. Its request sequence makes a
 * late result from a dismissed or superseded menu a no-op, while provider
 * registration order keeps appended menu entries stable.
 */
export class ProviderRequestCoordinator {
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly cache = new Map<string, CachedProviderResult>();
  private requestSequence = 0;

  constructor(options: ProviderRequestCoordinatorOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_PROVIDER_CACHE_TTL_MS;
  }

  request(
    context: ActionContext,
    providers: ActionProvider[],
    onUpdate: (results: ProviderActionResult[]) => void,
  ): () => void {
    const sequence = ++this.requestSequence;
    const abortController = new AbortController();
    const contextKey = getContextCacheKey(context);
    const results = new Map<string, ProviderActionResult>();

    const publish = () => {
      if (sequence !== this.requestSequence || abortController.signal.aborted) {
        return;
      }
      onUpdate(
        providers.flatMap((provider) => {
          const result = results.get(provider.capability.id);
          return result ? [result] : [];
        }),
      );
    };

    for (const provider of providers) {
      if (!provider.capability.available) continue;
      const initialActions = provider.getInitialActions?.(context) ?? [];
      if (initialActions.length > 0) {
        results.set(provider.capability.id, {
          providerId: provider.capability.id,
          actions: initialActions,
        });
      }
      const cacheKey = `${provider.capability.id}:${contextKey}`;
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        results.set(provider.capability.id, {
          providerId: provider.capability.id,
          actions: cached.actions,
        });
        continue;
      }
      this.cache.delete(cacheKey);
      void getProviderActions(
        provider,
        context,
        abortController.signal,
        this.timeoutMs,
      ).then((actions) => {
        if (
          actions === null ||
          sequence !== this.requestSequence ||
          abortController.signal.aborted
        ) {
          return;
        }
        const cacheTtlMs = provider.cacheTtlMs ?? this.cacheTtlMs;
        if (cacheTtlMs > 0) {
          this.cache.set(cacheKey, {
            actions,
            expiresAt: Date.now() + cacheTtlMs,
          });
        }
        results.set(provider.capability.id, {
          providerId: provider.capability.id,
          actions,
        });
        publish();
      });
    }

    publish();
    return () => {
      if (sequence !== this.requestSequence) return;
      abortController.abort();
      this.requestSequence += 1;
    };
  }

  clearCache(): void {
    this.cache.clear();
  }
}

/**
 * Keeps the immediate Tycho section in place while asynchronous providers add
 * actions after it. IDs are global action identities, so the first descriptor
 * wins and a provider cannot replace an app-owned operation.
 */
export function buildActionMenuModel({
  tychoActions,
  providerResults = [],
}: ActionMenuModelInput): ActionDescriptor[] {
  const actions: ActionDescriptor[] = [];
  const seenIds = new Set<string>();

  for (const descriptor of [
    ...tychoActions,
    ...providerResults.flatMap((result) => result.actions),
  ]) {
    if (seenIds.has(descriptor.id)) continue;
    seenIds.add(descriptor.id);
    actions.push(descriptor);
  }

  return actions;
}