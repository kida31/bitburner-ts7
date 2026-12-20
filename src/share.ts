import { NS } from "@ns";
import { execOnCluster, getCluster } from "./lib/cluster";
import { SHARE_SCRIPT } from "./lib/script-paths";

const GB_RESERVED = 1024 / 2;
const GB_RESERVED_F = 0.1;
const RAM_PREFERRED_F = 0.01;

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");

    const tracked: { threads: number; ttl: number }[] = [];

    const baseCost = ns.getScriptRam(SHARE_SCRIPT);
    if (baseCost < 1) {
        throw Error("wtf u do");
    }

    while (true) {
        ns.print("Checking for available ram...");
        const cluster = getCluster(ns);

        const ramPreferred = Math.ceil(cluster.ramMax * RAM_PREFERRED_F);
        const doNotTouchRam = Math.max(cluster.ramMax * GB_RESERVED_F, GB_RESERVED);

        let sharableRam = 0;
        if (doNotTouchRam < cluster.ramAvailable) {
            if (cluster.ramAvailable < GB_RESERVED) {
                // pass
            } else {
                sharableRam = ramPreferred;
                // assert
                if (ramPreferred > cluster.ramAvailable)
                    throw Error("Unexpected. PreferredRAM > available");
            }
        } else {
            sharableRam = Math.max(0, cluster.ramAvailable - doNotTouchRam);
        }

        const threads = Math.floor(sharableRam / baseCost);

        if (threads > 1) {
            // ns.print("Running t=", threads, " share threads.")
            const pids = execOnCluster(ns, SHARE_SCRIPT, { threadOrOptions: threads });
            if (pids.length > 0) {
                tracked.push({
                    threads: threads,
                    ttl: 10,
                });
            }
        } else {
            ns.print("Busy bees.");
        }

        await ns.sleep(2_000);
        tracked.forEach((obj) => (obj.ttl -= 1));
        while (tracked[0] && tracked[0].ttl < 1) {
            tracked.shift();
        }
        const utilizedThreads = tracked.reduce((total, obj) => total + obj.threads, 0);
        const text = `share.js - Sharing t=${utilizedThreads}=${ns.format.ram(utilizedThreads * baseCost)} power=${ns.getSharePower().toFixed(2)}`;
        ns.ui.setTailTitle(text);
    }
}
