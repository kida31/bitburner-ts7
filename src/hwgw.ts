import { AutocompleteData, NS } from "@ns";
import { planBatch } from "./lib/hacking/batch";
import { execOnCluster } from "./lib/cluster";
import { calcPreppedHeuristic, isPrepared } from "./lib/victimprep";
import { DotEnv } from "./lib/dotenv";

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    if (!(await tryWaitForServer(ns, target))) {
        ns.print(`WARNING Aborting`);
        return;
    }

    const hackFraction = DotEnv.get<number>(ns, "hackFraction") ?? 0.05;
    const plan = planBatch(ns, target, hackFraction);

    ns.print(plan.map((t) => JSON.stringify(t)).join("\n"));
    const maxTime = ns.getWeakenTime(target);
    ns.print("INFO Estimated time to finish: " + ns.format.time(maxTime));

    const pidSets = plan.map((p) =>
        execOnCluster(ns, p.script, {
            threadOrOptions: p.threads,
            args: p.args,
        }),
    );

    const pids = pidSets.flatMap((s) => s);
    if (pids.some((p) => p === 0) || pidSets.some((s) => s.length === 0)) {
        const pending = pids.filter((p) => p !== 0);
        ns.print(
            `Some failed to start. Cancelling pending (${pending.length})... (waiting ${1000 / 1000}s)`,
        );
        pending.forEach((p) => ns.kill(p));
        await ns.sleep(1_000);
    }
}

async function tryWaitForServer(ns: NS, target: string): Promise<boolean> {
    const MAX_RETRY = 5;

    for (let attmpt = 0; attmpt < MAX_RETRY; attmpt++) {
        if (isPrepared(ns, target)) {
            return true;
        }

        const score = calcPreppedHeuristic(ns, target);
        ns.print(`INFO target not fully prepped. (score=${score}`);
        if (score > 0.95) {
            return true;
        }
        ns.print(`Retrying...`);
        await ns.sleep(150);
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
