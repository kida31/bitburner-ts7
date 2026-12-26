import { AutocompleteData, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { Cheese } from "./lib/cheese";
import { PortStorage } from "./lib/portstorage";

export const CHEESE_BB_KEYS = "bb.js_keys" as const as keyof typeof globalThis;

const cli = createCLI({
    name: "BB Store",
    commands: {
        get: {
            run: async (ns, args) => {
                const [key, ..._] = args;
                if (key === undefined) {
                    const st = PortStorage.all(ns);
                    ns.tprint("INFO ", JSON.stringify(st, undefined, 2));
                } else {
                    const value = PortStorage.get(ns, key as string);
                    ns.tprint(`INFO Get ${key}=${value === undefined ? "" : value}`);
                }
            },
        },
        set: {
            run: async (ns, args) => {
                const [key, value, ..._] = args;
                if (value === undefined) {
                    ns.tprint("UNDEFINED");
                    ns.exit();
                }
                PortStorage.set(ns, key as string, value);
                ns.tprint(`SUCCESS Set ${key}=${value}`);
            },
        },
        unset: {
            run: async (ns, args) => {
                const [key, ..._] = args;

                PortStorage.remove(ns, key as string);
                ns.tprint(`SUCCESS Unset ${key}`);
            },
        },
    },
    autocomplete(data, args) {
        const keyList: string[] = Cheese.getValue<string[]>(CHEESE_BB_KEYS) ?? [];
        const options = [["get", "set", "unset"], keyList];
        const argIndex = data.command.endsWith(" ") ? args.length : args.length - 1;
        return options[argIndex] ?? [];
    },
    run(ns) {
        const st = PortStorage.all(ns);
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
