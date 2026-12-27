import { AutocompleteData, NS } from "@ns";
import { parseScriptArg, createCLI } from "./lib/terminal/cli";
import { Cheese } from "./lib/cheese";
import { PortStorage } from "./lib/portstorage";

export const CHEESE_BB_KEYS = "bb.js_keys" as const as keyof typeof globalThis;

const cli = createCLI({
    name: "env",
    commands: {
        get: {
            start: async (ns, args) => {
                const key = args[0] as string;

                if (key === undefined) {
                    ns.tprint("ERROR missing 'key' argument");
                    return;
                }

                const value = PortStorage.get(ns, key);
                if (value === undefined) {
                    ns.tprint(`ERROR key not defined: ${key}`);
                } else {
                    ns.tprint(`INFO ${value}`);
                }
            },
        },
        set: {
            start: async (ns, args, flags) => {
                const key = args[0] as string;

                if (key === undefined) {
                    ns.tprint("ERROR missing 'key' argument");
                    return;
                }

                const value = args[1];

                if (value === undefined) {
                    ns.tprint("ERROR Missing argument: 'value'");
                    return;
                }

                const sudo: boolean = flags.force || flags.f;

                if (!sudo) {
                    ns.tprint("ERROR Requires -f or --force to set value");
                    return;
                }

                const oldValue = PortStorage.get<typeof value>(ns, key);
                PortStorage.set(ns, key as string, parseScriptArg(value));
                ns.tprint(`SUCCESS ${key}=${oldValue} -> ${value}`);
            },
            options: [
                ["force", false],
                ["f", false],
            ],
        },
        unset: {
            start: async (ns, args, flags) => {
                const key = args[0] as string;

                if (key === undefined) {
                    ns.tprint("ERROR missing 'key' argument");
                    return;
                }

                const sudo: boolean = flags.force || flags.f;

                if (!sudo) {
                    ns.tprint("ERROR Requires -f or --force to set value");
                    return;
                }

                PortStorage.remove(ns, key);
                ns.tprint(`SUCCESS Unset ${key}`);
            },
            options: [
                ["force", false],
                ["f", false],
            ],
        },
    },
    autocomplete(data, args) {
        const keyList: string[] = Cheese.getValue<string[]>(CHEESE_BB_KEYS) ?? [];
        const subcommands = ["get", "set", "unset"];
        const options = [subcommands, keyList];
        const argIndex = data.command.endsWith(" ") ? args.length : args.length - 1;
        return options[argIndex] ?? [];
    },
    start(ns) {
        const st = PortStorage.all(ns);
        ns.tprint("INFO\n", JSON.stringify(st, undefined, 2));
    },
});

export async function main(ns: NS) {
    ns.disableLog("ALL");
    if (ns.self().server !== "home") {
        throw Error("Can only modify config from 'home'");
    }

    await cli.start(ns);
}

/**
 * @param {AutocompleteData} data - context about the game, useful for autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return cli.autocomplete(data, args);
}
