import { AutocompleteData, NS, ScriptArg } from "@ns";
import { planGW } from "./lib/hacking/batch";

export async function main(ns: NS): Promise<void> {
    ns.clearLog();
    ns.tprint(JSON.stringify(planGW(ns, "silver-helix")));
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: ScriptArg[]) {
    return [];
}
