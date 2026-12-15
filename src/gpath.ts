import { AutocompleteData, NS } from "@ns";
import { findPathTo } from "./lib/globalutils/connections";


export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    ns.tprint(`Connecting to ${target}`);

    const path = findPathTo(ns, ns.getHostname(), target);

    if (!path) {
        ns.tprint("No route found!");
        return;
    }

    ns.tprint(`Route: ${path.join(" -> ")}`);
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}