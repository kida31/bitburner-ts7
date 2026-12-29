/**
 * Utility "hooks" (react) or "magic command" (jupyter) to quickly modify script behaviour
 */
import { NS } from "@ns";
import { psAll } from "./globalutils";

type SingleInstanceOptions = {
    verbose?: boolean; // default: false
    context?: "global" | "server"; // unique globally or per server instance; default: global
    ignoreArgs?: boolean; // considers other scripts "the same" regardless of their arguments. (only script name)
    skipRamOverride?: boolean; // default=false, ns-KILL RAM is avoided and will be (added) when used. Skip if parent script already uses KILL
};

/** Behaviour to limit script to a single instance. */
export async function singleInstance(
    ns: NS,
    mode: "force" | "ignore" | "prompt",
    options: SingleInstanceOptions = {},
): Promise<void> {
    const {
        verbose = false,
        context = "global",
        ignoreArgs = false,
        skipRamOverride = false,
    } = options;

    const thisName = ns.getScriptName();
    const thisPid = ns.pid;
    const thisHostname = ns.self().server;

    // Other processes
    const psList = psAll(ns).filter(
        (p) =>
            p.filename === thisName &&
            p.pid !== thisPid &&
            (ignoreArgs || JSON.stringify(p.args) === JSON.stringify(ns.args)) &&
            (context === "global" || p.hostname === thisHostname),
    );

    if (psList.length === 0) return;

    let forceLatest: boolean;

    switch (mode) {
        case "force":
            forceLatest = true;
            break;
        case "ignore":
            forceLatest = false;
            break;
        case "prompt":
            if (verbose)
                ns.print(
                    "An instance of this script is already running. Prompting for 'force/ignore'.",
                );
            forceLatest = (await ns.prompt(
                "An instance of this script is already running.\nKeep latest script instance and kill old instance?",
                { type: "boolean" },
            )) as boolean;
            break;
        default: {
            throw new Error(`Unknown single-instance mode: ${mode}`);
        }
    }

    if (forceLatest) {
        if (verbose) ns.print("An instance of this script is already running. Kill old instances.");
        if (!skipRamOverride) ns.ramOverride(ns.ramOverride() + 0.5);
        psList.forEach((p) => ns["kill"](p.pid));
    } else {
        if (verbose)
            ns.print(
                "An instance of this script is already running. Ignoring new script instance.",
            );
        ns.exit();
    }
}

/**
 * Wrap ns so each ns function's RAM is reserved lazily, right before its first call.
 * Only the base RAM is paid statically; create one wrapper per script and reuse it.
 * A literal ns.ramOverride(<value>) as the first statement of main gives mem that cost;
 * reserved slack is kept and not grown until the calls actually need it.
 */
export function lazyNS(ns: NS): NS {
    const paid = new Set<string>();
    let paidRam = ns.getFunctionRamCost("baseCost");

    function wrap<T extends object>(target: T, path: string): T {
        const cache = new Map<PropertyKey, unknown>();
        return new Proxy(target, {
            get(t, prop) {
                if (cache.has(prop)) return cache.get(prop);
                const value = Reflect.get(t, prop, t);
                if (typeof prop === "symbol" || !Object.hasOwn(t, prop)) return value;

                const name = path ? `${path}.${String(prop)}` : String(prop);
                if (typeof value === "function") {
                    const fn = (...args: unknown[]) => {
                        if (!paid.has(name)) {
                            const cost = ns.getFunctionRamCost(name);
                            const before = ns.ramOverride();
                            const target = Math.max(before, paidRam + cost);
                            const after = ns.ramOverride(target);
                            if (after + 1e-9 < paidRam + cost) {
                                throw Error(`Could not reserve ${cost} GB RAM for ${name}`);
                            }
                            paid.add(name);
                            paidRam += cost;
                        }
                        return value.apply(t, args);
                    };
                    cache.set(prop, fn);
                    return fn;
                }
                if (value !== null && typeof value === "object") {
                    const wrapped = wrap(value, name);
                    cache.set(prop, wrapped);
                    return wrapped;
                }
                return value;
            },
        });
    }

    return wrap(ns, "");
}
