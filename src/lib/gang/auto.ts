import { AutocompleteData, NS, ScriptArg } from "@ns";
import { singleInstance } from "../magic";
import { buyStuffForGang } from "./combat";
import { recruitAll } from "./general";

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.ui.openTail();

    while (true) {
        recruitAll(ns);
        buyStuffForGang(ns);

    }
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: ScriptArg[]) {
    return [];
}
