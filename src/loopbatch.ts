import { AutocompleteData, NS } from "@ns";
import { singleInstance } from "./lib/magic";

import { isPrepared } from "./lib/hacking/targeting";
import { DotEnv } from "./lib/dotenv";
import { hwgw } from "./lib/hacking/hwgw";

// test file for misc function calls
let hiccups: Record<string, number> = {};

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");
    ns.clearLog();

    const target = ns.args[0] as string;
    hiccups[target] = 0;
    let batchCount = 0;

    while (true) {
        const minDelay = DotEnv.getOrSet<number>(ns, "minDelay", 200);
        const hackFraction = DotEnv.getOrSet<number>(ns, "hackFraction", 0.02);
        const loopInterval = Math.ceil(1.1 * 3 * minDelay);

        if (typeof minDelay !== "number") {
            throw Error("minDelay is not a number");
        }

        const updateTitle = () => {
            const wTimeInfo = `s/w=${ns.format.number(ns.getWeakenTime(target) / 1000, 0)}`;
            ns.ui.setTailTitle(
                `HWGW [${ns.args}] f=${ns.format.percent(hackFraction, 2)} dt=${minDelay}(+${loopInterval}) ${wTimeInfo} #${batchCount}(-${hiccups[target] ?? 0})`,
            );
        };

        const isReady = await tryWaitForServer(ns, target);
        if (!isReady) {
            ns.print(`WARNING Not prepped in time. Aborting...`);
            return;
        }

        const results = hwgw(ns, target, hackFraction);
        if (results.length === 0) {
            ns.print("Not enough resources");
            await ns.sleep(5_000);
        } else {
            batchCount++;
            ns.clearLog();
            for (const r of results.map(({ processes, ...r }) => r)) {
                ns.print(JSON.stringify(r));
            }
        }

        updateTitle();
        await ns.sleep(loopInterval);
    }
}

async function tryWaitForServer(ns: NS, target: string): Promise<boolean> {
    const waitTime = ns.getWeakenTime(target); // arbitrary
    const intervalMs = 200;
    const retries = Math.ceil(waitTime / intervalMs);

    for (let attmpt = 0; attmpt < retries; attmpt++) {
        if (isPrepared(ns.getServer(target))) {
            return true;
        }

        // const score = calcPreppedHeuristic(ns, target);
        // ns.print(`INFO target not fully prepped. (score=${score}`);
        // if (score > 0.95) {
        //     return true;
        // }
        hiccups[target]++;
        await ns.sleep(intervalMs);
    }

    return false;
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}
