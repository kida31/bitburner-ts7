import { AutocompleteData, NS } from "@ns";
import { planBatch } from "./lib/hacking/batch";
import { execOnCluster } from "./lib/cluster";
import { getPrepHeuristic, isPrepared } from "./lib/victimprep";
import { getValue } from "./lib/storage";

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    if (!(await tryWaitForServer(ns, target))) {
        ns.print(`WARNING Aborting`);
        return;
    }

    const plan = planBatch(ns, target, await getValue(ns, "hack_fraction"));

    ns.print(plan);
    ns.print("Expected time to finish: Delay+" + ns.getWeakenTime(target) / 1000);

    const pidSets = plan.map((p) =>
        execOnCluster(ns, p.script, {
            threadOrOptions: p.threads,
            args: p.args,
        }),
    );

    const pids = pidSets.flatMap((s) => s);
    if (pids.some((p) => p === 0) || pidSets.some((s) => s.length === 0)) {
        const pending = pids.filter((p) => p !== 0);
        ns.print("Some failed to start. Cancelling pending...", pending.length);
        pending.forEach((p) => ns.kill(p));
    }
}

async function tryWaitForServer(ns: NS, target: string): Promise<boolean> {
    const MAX_RETRY = 5;

    for (let attempt = 0; attempt < MAX_RETRY; attempt++) {
        if (isPrepared(ns, target)) {
            return true;
        }

        const score = getPrepHeuristic(ns, target);
        ns.print(`INFO target fully not prepared. (score=${score}`);
        if (score > 0.9) {
            return true;
        }
        ns.print(`Retrying...`);
        await ns.sleep(100);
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
