/**
 * A hacky way to create globally available cache. Only per session.
 */

const CACHE_NAMESPACE = "dotcache";

function getCache() {
    // @ts-expect-error
    globalThis[CACHE_NAMESPACE] ??= {};
    return globalThis[CACHE_NAMESPACE as keyof typeof globalThis] as Record<string, unknown>;
}

export const DotCache = getCache();
