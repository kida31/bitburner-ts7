import { NS } from "@ns";
import sha256 from "js-sha256";
import { loadNamespace } from "./portstorage"; // this already incures cost for ns.self().server;

/** Configure whitelist of functions and cache-hits here */
const RULES = {
    getScriptRam: {
        key: (ns, [script, host]) => {
            const currentHost = ns.self().server;
            if (host !== undefined && host !== currentHost) return undefined;
            // shortcut: hashes only the entry file, imported-file changes can leave RAM stale; revisit if scripts use unbundled imports.
            return calcHash(JSON.stringify([currentHost, script, ns.read(script)]));
        },
    },
    getServerMaxMoney: { key: (ns, [host]) => host ?? currentHost(ns) },
    getServerMinSecurityLevel: { key: (ns, [host]) => host ?? currentHost(ns) },
    getServerBaseSecurityLevel: { key: (ns, [host]) => host ?? currentHost(ns) },
    getServerRequiredHackingLevel: { key: (ns, [host]) => host ?? currentHost(ns) },
    getServerNumPortsRequired: { key: (ns, [host]) => host ?? currentHost(ns) },
    getServerGrowth: { key: (ns, [host]) => host ?? currentHost(ns) },
    getFavorToDonate: {},
} satisfies { [K in NSFunctionName]?: CacheRule<K> };

type NSFunctionName = {
    [K in keyof NS]: NS[K] extends (...args: any[]) => any ? K : never;
}[keyof NS];

type CacheRule<K extends NSFunctionName> = {
    /** Return undefined to bypass the cache for this call. Defaults to hashing the arguments. */
    key?: (ns: NS, args: Parameters<NS[K]>) => string | undefined;
};

let thisHost: string | undefined;

function currentHost(ns: NS): string {
    return (thisHost ??= ns.self().server);
}

type AllowedFunction = keyof typeof RULES;
export type CachedNS = Pick<NS, AllowedFunction>;

const CacheStorage = loadNamespace("nscache");
/** Peculiar: ESBundle creates one set for each script that imports this.
 * So this is not a shared set between imports, but per script. */
const paidFunctions: Set<AllowedFunction> = new Set();

export const nscache = (ns: NS): CachedNS => {
    const cached = {} as CachedNS;
    for (const name of Object.keys(RULES) as AllowedFunction[]) {
        Object.assign(cached, bind(ns, name));
    }
    return cached;
};

function bind<K extends AllowedFunction>(ns: NS, name: K): Pick<NS, K> {
    const rule = RULES[name] as CacheRule<K>;
    const fn = (...args: Parameters<NS[K]>) => {
        const key = rule.key ? rule.key(ns, args) : defaultKey(args);
        return getOrCall(ns, name, args, key);
    };
    return { [name]: fn } as unknown as Pick<NS, K>;
}

function getOrCall<K extends AllowedFunction>(
    ns: NS,
    name: K,
    args: Parameters<NS[K]>,
    key: string | undefined,
): ReturnType<NS[K]> {
    ns.tprint("[nscache] call", name, args, "key=", key); // debugprint
    if (key !== undefined) {
        const cached = readCache(ns, name, key);
        if (cached !== undefined) {
            ns.tprint("[nscache] hit", name, key); // debugprint
            return cached as ReturnType<NS[K]>;
        }
        ns.tprint("[nscache] miss", name, key); // debugprint
    } else {
        ns.tprint("[nscache] no key, bypass cache", name); // debugprint
    }

    addRam(ns, name);
    ns.tprint("[nscache] calling ns." + name, args); // debugprint
    const result = callNS(ns, name, args);
    if (key !== undefined) {
        writeCache(ns, name, key, result);
        ns.tprint("[nscache] stored", name, key, result); // debugprint
    }
    return result;
}

function callNS<K extends NSFunctionName>(
    ns: NS,
    name: K,
    args: Parameters<NS[K]>,
): ReturnType<NS[K]> {
    const fn = ns[name] as (...args: Parameters<NS[K]>) => ReturnType<NS[K]>;
    return fn.apply(ns, args);
}

function readCache(ns: NS, name: AllowedFunction, key: string): unknown {
    const entries = CacheStorage.getOrDefault<Record<string, unknown>>(ns, name, {});
    return Object.prototype.hasOwnProperty.call(entries, key) ? entries[key] : undefined;
}

function writeCache(ns: NS, name: AllowedFunction, key: string, value: unknown) {
    const entries = CacheStorage.getOrDefault<Record<string, unknown>>(ns, name, {});
    entries[key] = value;
    CacheStorage.set(ns, name, entries);
}

function addRam(ns: NS, name: AllowedFunction) {
    if (paidFunctions.has(name)) {
        ns.tprint("[nscache] RAM already paid", name); // debugprint
        return;
    }

    const before = ns.ramOverride();
    const cost = ns.getFunctionRamCost(name);
    const after = ns.ramOverride(before + cost);
    if (after + 1e-9 < before + cost) {
        throw Error(`Could not reserve ${cost} GB RAM for ${name}`);
    }
    ns.tprint("[nscache] added RAM", cost, name); // debugprint
    paidFunctions.add(name);
}

function defaultKey(args: unknown[]): string {
    // shortcut: JSON keying treats undefined/null alike and cannot encode BigInt or circular args.
    return calcHash(JSON.stringify(args));
}

function calcHash(inputStr: string): string {
    return sha256.create().update(inputStr).hex();
}

export async function main(ns: NS): Promise<void> {
    ns.tprint(nscache(ns)["getScriptRam"]("foo.js"));

    // This script costs the base RAM plus portstorage; getScriptRam RAM is added only on a cache miss.
    ns.tprint("This script costed=", ns.ramOverride());
}

export function clearNsCache(ns: NS) {
    const keys = Object.keys(CacheStorage.all(ns));
    for (const k of keys) {
        CacheStorage.remove(ns, k);
    }
}
