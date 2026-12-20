/** Global in-memory storage. Will case memory leaks if you are not mindful of its usage. */
export const Cheese = (() => {
    const CACHE_KEY = "cheese.v0" as keyof typeof globalThis;

    // @ts-expect-error
    globalThis[CACHE_KEY] ??= {}; // initialize; ignore "read-only"
    const cache = globalThis[CACHE_KEY];

    function getValue<T>(key: string): T | undefined {
        return cache[key] as T;
    }

    function setValue<T>(key: string, value: T): void {
        cache[key] = value;
    }

    function removeValue(key: string) {
        delete cache[key];
    }

    return { getValue, setValue, removeValue };
})();
