import { AutocompleteData, NS, Server } from "@ns";
import { singleInstance } from "./lib/magic";

import { isPrepared } from "./lib/hacking/targeting";
import { DotEnv } from "./lib/dotenv";
import { hwgw } from "./lib/hacking/hwgw";

// test file for misc function calls

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");
    ns.clearLog();

    const target = ns.args[0] as string;
    let batchCount = 0;

    const tracker = trackServer(ns, target);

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
                `HWGW [${ns.args}] f=${ns.format.percent(hackFraction, 2)} dt=${minDelay}(+${loopInterval}) ${wTimeInfo} #${batchCount} ok=${ns.format.percent(tracker.okness(), 1)})`,
            );
        };

        tracker.update();

        let hackApproved = false;
        {
            // Waits a total of this time, in intervals to check for a state
            const totalWaitTIme = ns.getWeakenTime(target); // arbitrary
            const intervalMs = 100;
            const retries = Math.ceil(totalWaitTIme / intervalMs);

            for (let attmpt = 0; attmpt < retries; attmpt++) {
                tracker.update();
                if (tracker.isRelativelyPrepped()) {
                    hackApproved = true;
                    break;
                }
                await ns.sleep(intervalMs);
            }
        }

        if (!hackApproved) {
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
        if (batchCount % 1000 === 0) await ns.sleep(1_000);
    }
}

function trackServer(ns: NS, hostname: string) {
    const historyMaxTimeMs = 10_000;

    const history: {
        timestampMs: number;
        isPrepped: boolean;
        // state: Server;
    }[] = [];

    function update() {
        const snapshot = ns.getServer(hostname);
        const nowMs = performance.now();

        history.push({
            // state: snapshot,
            timestampMs: nowMs,
            isPrepped: isPrepared(snapshot),
        });

        for (const h of history.filter((h) => nowMs - h.timestampMs > historyMaxTimeMs)) {
            const idx = history.indexOf(h);
            history.splice(idx);
        }
    }

    function isRelativelyPrepped(): boolean {
        return history.some((h) => h.isPrepped);
    }

    function okness(): number {
        return history.filter((h) => h.isPrepped).length / history.length;
    }

    return {
        update,
        isRelativelyPrepped,
        okness,
    };
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return data.servers;
}
