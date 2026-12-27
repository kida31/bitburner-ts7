import { AutocompleteData, NS } from "@ns";
import { autoPurchase, estimatePurchase } from "./lib/infra/cloud-servers";
import { createCLI } from "./lib/terminal/cli";

const cli = createCLI({
    name: "Cloud Server Purchases",
    description: "Helper to buy cloud servers and upgrades",
    commands: {
        buy: {
            description: "Buy upgrades and servers until budget is empty.",
            start(ns, args, _flags) {
                const f = args.length > 0 ? (args[0] as number) : 0.9;
                autoPurchase(ns, f);
            },
        },
    },
    start(ns, args, _flags) {
        const f = args.length > 0 ? (args[0] as number) : 0.9;
        const est = estimatePurchase(ns, f);
        if (!est) {
            ns.tprint("NO ESTIMATE: no upgrades fit the budget.");
        } else {
            const { cost, gain } = est;
            ns.tprint(`INFO Estimate: +${ns.format.ram(gain)} for ${ns.format.money(cost)}.`);
        }
    },
});

export async function main(ns: NS): Promise<void> {
    await cli.start(ns);
}

/**
@param {AutocompleteData} data - context about the game, useful when autocompleting
@param {string[]} args - current arguments, not including "run script.js"
@returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}
