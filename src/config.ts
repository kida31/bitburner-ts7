import { AutocompleteData, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { DB_SOURCE_FILE, getStorage, getStorageLocal, getValue, setValue } from "./lib/storage";

const a: number = 123;

const cli = createCLI({
    name: "Config",
    commands: {
        get: {
            run: async (ns, args) => {
                const [key, ..._] = args;

                if (key !== undefined) {
                    const value = await getValue(ns, key as string);
                    ns.tprint(`INFO Get ${key}=${value === undefined ? "" : value}`);
                } else {
                    const st = await getStorage(ns);
                    ns.tprint("INFO ", JSON.stringify(st, undefined, 2));
                }
            },
        },
        set: {
            run: async (ns, args) => {
                const [key, value, ..._] = args;
                await setValue(ns, key as string, value);
                ns.tprint(`SUCCESS Set ${key}=${value}`);
            },
        },
    },
    autocomplete(data, args) {
        if (args.length === 0) {
            return ["get", "set"];
        }

        return [];
    },
});

export async function main(ns: NS) {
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
