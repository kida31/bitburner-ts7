import { AutocompleteData, NS, ScriptArg } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { Cheese } from "./lib/cheese";
import { DotEnv } from "./lib/dotenv";

export const CHEESE_ENV_KEYS = "env.js_keys" as const as keyof typeof globalThis;

const cli = createCLI({
    name: "env",
    commands: {
        get: {
            run: async (ns, args) => {
                const [key, ..._] = args;
                if (key === undefined) {
                    const st = DotEnv.all(ns);
                    ns.tprint("INFO ", JSON.stringify(st, undefined, 2));
                } else {
                    const value = DotEnv.get(ns, key as string);
                    ns.tprint(`INFO Get ${key}=${value === undefined ? "" : value}`);
                }
            },
        },
        set: {
            run: async (ns, args) => {
                const [key, value, ..._] = args;
                DotEnv.set(ns, key as string, cleanParseValue(value));
                ns.tprint(`SUCCESS Set ${key}=${value}`);
            },
        },
        unset: {
            run: async (ns, args) => {
                const [key, ..._] = args;

                DotEnv.remove(ns, key as string);
                ns.tprint(`SUCCESS Unset ${key}`);
            },
        },
    },
    autocomplete(data, args) {
        const keyList: string[] = Cheese.getValue<string[]>(CHEESE_ENV_KEYS) ?? [];
        const options = [["get", "set", "unset"], keyList];
        const argIndex = data.command.endsWith(" ") ? args.length : args.length - 1;
        return options[argIndex] ?? [];
    },
    run(ns) {
        const st = DotEnv.all(ns);
        ns.tprint("INFO ", JSON.stringify(st, undefined, 2));
    },
});

export async function main(ns: NS) {
    if (ns.getHostname() !== "home") {
        throw Error("Can only modify config from 'home'");
    }

    ns.ramOverride(1.75); // cli.run causes +1GB mistakenly
    await cli.run(ns);
}

/**
 * @param {AutocompleteData} data - context about the game, useful for autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return cli.autocomplete(data, args);
}

// args values are funky. Clean up to expected types
function cleanParseValue(value: ScriptArg): unknown {
    if (typeof value !== "string") return value;

    // Try number
    if (value.trim() !== "" && Number.isFinite(Number(value))) {
        return Number(value);
    }

    // Try boolean
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;

    // Fallback to string
    return value;
}
