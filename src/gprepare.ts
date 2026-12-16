import { NS } from "@ns";
import { scanAll } from "./lib/globalutils";
import { isPrepared } from "./lib/victimprep";
import { getCluster } from "./lib/cluster";
import { PREPARE_SCRIPT, WEAKEN_SCRIPT } from "./lib/script-paths";

const MAX_WEAKEN_TIME_PATIENCE_MS = 60 * 60 * 1000;
const MAX_WEAKEN_THREADS_FR = 0.8;

export async function main(ns: NS): Promise<void> {
    const sRam = ns.getScriptRam(WEAKEN_SCRIPT);
    const cluster = getCluster(ns, sRam);
    const tMax = Math.floor((MAX_WEAKEN_THREADS_FR * cluster.ramMax) / sRam);

    ns.disableLog("ALL");
    const player = ns.getPlayer();
    Array.from(scanAll(ns))
        .map((s) => ns.getServer(s))
        .filter((s) => s.hostname !== "home" && !s.purchasedByPlayer)
        .filter((s) => (s.requiredHackingSkill ?? 0) < player.skills.hacking && s.hasAdminRights)
        .filter((s) => !isPrepared(ns, s.hostname))
        .filter((s) => {
            const wt = Math.ceil(ns.getWeakenTime(s.hostname));
            const dSec =
                ns.getServerSecurityLevel(s.hostname) - ns.getServerMinSecurityLevel(s.hostname);
            const tWeaken = dSec / 0.05;
            if (tWeaken > tMax) {
                ns.tprint(`${s.hostname} > Skipped due to high weaken threads (thd=${tWeaken}) `);
                return false;
            }

            if (wt > MAX_WEAKEN_TIME_PATIENCE_MS) {
                ns.tprint(`${s.hostname} > Skipped due to long weaken time (t=${wt / 1000}s) `);
                return false;
            } else {
                return true;
            }
        })
        .forEach((s) => ns.run(PREPARE_SCRIPT, 1, s.hostname));
}
