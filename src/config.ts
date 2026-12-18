import { AutocompleteData, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { getStorage, getValue, setValue } from "./lib/storage";

const SILLY_SHENANIGAN_KEY =
    "config.js_autocomplete_shenanigans" as const as keyof typeof globalThis;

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
        const keyList: string[] = globalThis[SILLY_SHENANIGAN_KEY] ?? [];
        const options = [["get", "set"], keyList];
        const argIndex = data.command.endsWith(" ") ? args.length : args.length - 1;
        return options[argIndex] ?? [];
    },
});

export async function main(ns: NS) {
    {
        const st = await getStorage(ns);
        // @ts-expect-error
        globalThis[SILLY_SHENANIGAN_KEY] = Object.keys(st);
    }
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
