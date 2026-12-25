import { NS } from "@ns";
import { psAll } from "/lib/globalutils";
import { singleInstance } from "/lib/magic";

// Garbage collector
const WHITELIST_PID_END = 10;
const INTERVAL_MS = 30_000;
const DELAY_MS = 1_000;

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    ns.clearLog();

    await singleInstance(ns, "force", { ignoreArgs: true });
    while (true) {
        const pids = psAll(ns).map((p) => p.pid);
        const pidSet = new Set(pids);
        const upperBound = Math.max(...pids);

        await ns.sleep(DELAY_MS); // Buffer to avoid collision
        for (let i = WHITELIST_PID_END + 1; i < upperBound; i++) {
            if (pidSet.has(i)) continue; // Ignore running process

            const ph = ns.port.getHandle(i);
            if (!ph.isEmpty()) {
                const val = ph.peek();
                ns.print(`Clearing port #${i} = ${JSON.stringify(val).substring(0, 100)}`);
            }
            ph.clear();
        }

        ns.print("Idling...");
        await ns.sleep(INTERVAL_MS);
    }
}
