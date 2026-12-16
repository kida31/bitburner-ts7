import { AutocompleteData, NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const newNs = {...ns, args: ns.args.splice(1)};
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}