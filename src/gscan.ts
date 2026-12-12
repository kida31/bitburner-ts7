import { NS } from "@ns";
import { FindPaths, findPathTo, psAll, scanAll } from "./lib/globalutils";
import { asTable } from "./lib/terminal/pretty";
import { HACK_SCRIPT } from "./lib/hacking/batch";

const HWGW_SCRIPT = "loopbatch.js"

export async function main(ns: NS): Promise<void> {
    const data = ns.flags([
        ['maxDistance', -1],
        ['d', -1],
        ['owned', false], // Show owned
        ['o', false],
        ['rooted-only', false], // hide non-rooted
        ['r', false],
        ['all', false], // overrides all other filters. Show all.
    ]);
    const allOverride: boolean = data.all; // overrides some filter rules

    const maxDistance: number = Math.max(data.maxDistance, data.d, (allOverride ? 999 : -1));
    const showOwned: boolean = data.owned || data.o || allOverride;
    const showUnrooted: boolean = data["rooted-only"] || data.r || allOverride;

    const servers = Array.from(scanAll(ns));
    const asPercent = (f: number, prec: number = 1) => `${(f * 100).toFixed(prec)}%`

    const paths = FindPaths(ns, "home");
    const distance = Object.fromEntries(paths.map(p => [p.destination, p.path.length - 1]))

    const showedServers = servers
        .sort((a, b) => distance[a] - distance[b])
        .filter(s => maxDistance < 0 || distance[s] < maxDistance)
        .filter(s => showOwned || !ns.getServer(s).purchasedByPlayer)
        .filter(s => showUnrooted || ns.getServer(s).hasAdminRights);

    const ps = psAll(ns);

    ns.tprint(
        "INFO\n",
        asTable(showedServers
            .map(name => {
                const srv = ns.getServer(name);
                const minSec = ns.getServerMinSecurityLevel(name);
                const curSec = ns.getServerSecurityLevel(name);
                const isTargeted = ps
                    .filter(p => p.filename === HACK_SCRIPT || p.filename === HWGW_SCRIPT)
                    .filter(p => p.args[0] === name)
                    .length > 0;
                const data: any = {
                    host: name,
                    "money max": srv.moneyMax ? srv.moneyMax.toLocaleString("en-US") : "",
                    "money %": srv.moneyAvailable && srv.moneyMax ? asPercent(srv.moneyAvailable / srv.moneyMax) : "",
                    "security %": asPercent(curSec / minSec),
                    "RAM": srv.maxRam,
                    "root": srv.hasAdminRights ? "yes" : "",
                    "backdoor": srv.backdoorInstalled ? "yes" : "",
                    "distance": distance[name],
                    "reqHack": srv.requiredHackingSkill ?? "-",
                    "targeted": isTargeted ? "x" : "",
                    "prepped": srv.moneyAvailable && srv.moneyMax && ((srv.moneyAvailable / srv.moneyMax) == 1) ? "x" : "",
                };
                if (!showUnrooted) {
                    delete data.root
                };
                return data
            })
        ),
        `Showing ${showedServers.length} out of ${servers.length} servers.`
    );
}
