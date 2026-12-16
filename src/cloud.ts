import { AutocompleteData, NS } from "@ns";
import { CloudUpgradeOption, sortedUpgradeOptions, calcOptions, autoPurchase } from "./lib/cloud-servers";



export async function main(ns: NS): Promise<void> {
    autoPurchase(ns, 1.0);
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}
