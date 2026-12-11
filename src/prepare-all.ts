import { NS } from "@ns";
import { FindAllServers } from "./lib/find-all";


const MAX_WEAKEN_TIME_PATIENCE_MS = 10 * 60 * 1000;

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    const player = ns.getPlayer();
    Array.from(FindAllServers(ns))
        .filter(s => s !== "home")
        .map(s => ns.getServer(s))
        .filter(s => (s.requiredHackingSkill ?? 0) < player.skills.hacking)
        .filter(s => {
            const wt = Math.ceil(ns.getWeakenTime(s.hostname));
            if (wt > MAX_WEAKEN_TIME_PATIENCE_MS) {
                ns.tprint(`${s.hostname} > Skipped due to long weaken time (${wt / 1000}s) `)
                return false;
            } else {
                return true;
            }
        })
        .forEach(s => ns.run("prepare.js", 1, s.hostname));
}
