import { AutocompleteData, NS } from "@ns";
import { main as runHwgw } from "./hwgw";

// test file for misc function calls
export async function main(ns: NS): Promise<void> {
    ns.print("Hello World");
    const INTERVAL_MS = 800;
    while(true) {
        ns.print("Starting hwgw.")
        await runHwgw(ns);
        await ns.sleep(INTERVAL_MS);
    }
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
  return data.servers;
}