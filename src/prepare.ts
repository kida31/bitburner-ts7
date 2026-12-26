import { AutocompleteData, NS } from "@ns";
import { prepareGrowth, prepareSecurity } from "./lib/hacking/preparation";
import { singleInstance } from "./lib/magic";

export async function main(ns: NS): Promise<void> {
  ns.disableLog("ALL");
  await singleInstance(ns, "force");
  const target = ns.args[0] as string ?? ns.getHostname();
  
  ns.tprint("Starting preparation for ", target);

  ns.print("INFO [Required] minimizing security");
  await prepareSecurity(ns, target);
  ns.print("INFO [Growing] maximizing money");
  await prepareGrowth(ns, target);
  ns.print("INFO [Cleanup] minimizing security")
  await prepareSecurity(ns, target);

  ns.tprint("INFO ", target, " is at min security and max growth");
  ns.ui.closeTail();
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
  return data.servers;
}