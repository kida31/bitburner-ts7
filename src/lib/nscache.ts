import { NS } from "@ns";
import sha256 from "js-sha256";
import { loadNamespace } from "./portstorage";

export const nscache = (ns: NS) => new NSCache(ns);

const CacheStorage = loadNamespace("nscache");

const functionWhiteList = ["getScriptRam"] as const satisfies (keyof NS)[];
type AllowedFunction = (typeof functionWhiteList)[number];

/** A wrapper around ns to fetch (if possible) cached values
 * instead of using the original function and incurring RAM cost.
 * Cachable functions are whitelisted explicitely.
 * RAM cost is added dynamically on the first non-cached call. or cache miss.
 * Each whitelisted function may implement its cache validation
 * (e.g. hashing something to find out whether it needs recalculating).
 */
export class NSCache implements Partial<NS> {
    private ns: NS;
    private functionSet: Set<unknown>;

    constructor(ns: NS) {
        this.ns = ns;
        this.functionSet = new Set();
    }

    private set(functionName: AllowedFunction, key: string, value: unknown) {
        const funcCache = CacheStorage.getOrDefault<Record<string, unknown>>(
            this.ns,
            functionName,
            {},
        );
        funcCache[key] = value;
        CacheStorage.set(this.ns, functionName, funcCache);
    }

    private get(functionName: AllowedFunction, key: string) {
        const funcCache = CacheStorage.getOrDefault<Record<string, unknown>>(
            this.ns,
            functionName,
            {},
        );
        return funcCache[key];
    }

    getScriptRam(...args: any[]): number {
        return this.getOrCall("getScriptRam", ...args) as number;
    }

    private addRam(functionName: string) {
        if (this.functionSet.has(functionName)) return;

        this.ns.tprint("Added RAM cost for ", functionName);

        const value = this.ns.getFunctionRamCost(functionName);
        this.ns.ramOverride(this.ns.ramOverride() + value);
        this.functionSet.add(functionName);
    }

    /** */
    private getOrCall(functionName: AllowedFunction, ...args: any[]): unknown {
        // get cached value, or add ram and call.

        // hardcoded exmaple
        if (functionName === "getScriptRam") {
            // in this case, the value is assumed to be static for this file
            const thisHashFunc = (script: string, host?: string) =>
                calcHash(host + this.ns.read(script));
            // @ts-expect-error
            const thisHash = thisHashFunc(...args);
            this.ns.tprint(thisHash);
            const cachedValue = this.get(functionName, thisHash);

            if (cachedValue) {
                this.ns.tprint("using cached value");
                return cachedValue;
            }

            this.addRam(functionName);
            // @ts-expect-error
            const result = this.ns[functionName](...args);
            this.set(functionName, thisHash, result);
            return result;
        }

        throw Error("not implemented");
    }
}

function calcHash(inputStr: string): string {
    return sha256.create().update(inputStr).hex();
}

export async function main(ns: NS): Promise<void> {
    ns.tprint(nscache(ns)["getScriptRam"]("foo.js")); // Calling it like this skips the ramcost.

    // e.g. this script currently costs zero additional RAM (only 1.6gb base cost + portstorage cost of 0.05)
    // but can be called and returns the ram cost of foo.js fine

    // RAM cost is only added on first time this function is called;
    ns.tprint("This script costed=", ns.ramOverride());
    /* Logs:
    [home /]> run lib/nscache.js 
    Running script with 1 thread, pid 5156 and args: [].
    lib/nscache.js: a08b1239f8a5f427e2b38e1f56200c511c022e298b280484e39909db6feff2ef
    lib/nscache.js: Added RAM cost for getScriptRam
    lib/nscache.js: 1.7
    lib/nscache.js: This script costed=1.75
    [home /]> run lib/nscache.js 
    Running script with 1 thread, pid 5157 and args: [].
    lib/nscache.js: a08b1239f8a5f427e2b38e1f56200c511c022e298b280484e39909db6feff2ef
    lib/nscache.js: using cached value
    lib/nscache.js: 1.7
    lib/nscache.js: This script costed=1.65
    */
}
