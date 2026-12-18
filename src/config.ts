import { AutocompleteData, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { getStorageLocal, getValueLocal, setValueLocal } from "./lib/storage";

const GLOBAL_CONFIG_KEY = "config.js_keys" as const as keyof typeof globalThis;

const cli = createCLI({
    name: "Config",
    commands: {
        get: {
            run: async (ns, args) => {
                const [key, ..._] = args;
                if (key === undefined) {
                    const st = getStorageLocal(ns);
                    ns.tprint("INFO ", JSON.stringify(st, undefined, 2));
                } else {
                    const value = await getValueLocal(ns, key as string);
                    ns.tprint(`INFO Get ${key}=${value === undefined ? "" : value}`);
                }
            },
        },
        set: {
            run: async (ns, args) => {
                const [key, value, ..._] = args;
                setValueLocal(ns, key as string, value);
                ns.tprint(`SUCCESS Set ${key}=${value}`);
            },
        },
    },
    autocomplete(data, args) {
        const keyList: string[] = globalThis[GLOBAL_CONFIG_KEY] ?? [];
        const options = [["get", "set"], keyList];
        const argIndex = data.command.endsWith(" ") ? args.length : args.length - 1;
        return options[argIndex] ?? [];
    },
});

export async function main(ns: NS) {
    ns.ramOverride(1.75); // cli.run causes +1GB mistakenly
    if (ns.getHostname() !== "home") {
        throw Error("Can only modify config from 'home'");
    }
    
    const st = getStorageLocal(ns);
    // @ts-expect-error
    globalThis[GLOBAL_CONFIG_KEY] = Object.keys(st);

    await cli.run(ns);
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return cli.autocomplete(data, args);
}
