import { AutocompleteData, NS } from "@ns";
import { main as runHwgw } from "./hwgw";
import { singleInstance } from "./lib/magic";
import { DotEnv } from "./lib/dotenv";

// test file for misc function calls
export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    await singleInstance(ns, "force");
    ns.print("Hello World");
    while (true) {
        const minDelay = DotEnv.get<number>(ns, "minDelay") ?? 200;
        if (typeof minDelay !== "number") {
            throw Error("minDelay is not a number");
        }
        const INTERVAL_MS = Math.ceil(1.1 * 3 * minDelay);
        ns.print("Starting hwgw.");
        ns.ui.setTailTitle(`loop hwgw ${ns.args} minDelay=${minDelay}`);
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
