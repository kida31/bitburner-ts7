import { NS } from "@ns";
import { FindPaths, psAll, scanAll } from "./lib/globalutils";
import { asTable } from "./lib/terminal/pretty";
import { HACK_SCRIPT, HWGW_SCRIPT } from "./lib/script-paths";
import { isPrepared } from "./lib/victimprep";
import { runLogApp } from "./lib/terminal/cli";
import { singleInstance } from "./lib/magic";
import { calcScoreLevelWeighted, calcScoreWIP, calcSimpleScore } from "./lib/hacking/targeting";

export async function main(ns: NS): Promise<void> {
    const data = ns.flags([
        ["maxDistance", -1], // hops away
        ["d", -1],
        ["owned", false], // Show owned
        ["o", false],
        ["unhackable", false], // show non-hackable, (root + hack level)
        ["h", false],
        ["all", false], // overrides all other filters. Show all.
        ["a", false],
        ["h", false], // hold
    ]);
    const allOverride: boolean = data.all || data.a; // overrides some filter rules

    const maxDistance: number = Math.max(data.maxDistance, data.d, allOverride ? 999 : -1);
    const showOwned: boolean = data.owned || data.o || allOverride;
    const showUnhackable: boolean = data["unhackable"] || data.h || allOverride; // unprofitable
    const holdThat: boolean = data.h;

    ns.disableLog("ALL");
    if (holdThat) {
        await singleInstance(ns, "force");
        await runLogApp(ns, {
            getContent: async () => GScanTable({ ns, maxDistance, showOwned, showUnhackable }),
            getTitle: async () => "gscan",
        });
    } else {
        ns.tprint("INFO\n" + GScanTable({ ns, maxDistance, showOwned, showUnhackable }));
    }
}

function GScanTable({
    ns,
    maxDistance,
    showOwned,
    showUnhackable,
}: {
    ns: NS;
    // allOverride: boolean,
    maxDistance: number;
    showOwned: boolean;
    showUnhackable: boolean;
}) {
    const servers = Array.from(scanAll(ns));
    const asPercent = (f: number, prec: number = 1) => `${(f * 100).toFixed(prec)}%`;

    const paths = FindPaths(ns, "home");
    const distance = Object.fromEntries(paths.map((p) => [p.destination, p.path.length - 1]));

    const showedServers = servers
        .sort((a, b) => distance[a] - distance[b])
        .filter((s) => maxDistance < 0 || distance[s] < maxDistance)
        .filter((s) => showOwned || !ns.getServer(s).purchasedByPlayer)
        .filter(
            (s) =>
                showUnhackable ||
                (ns.hasRootAccess(s) &&
                    ns.getServerRequiredHackingLevel(s) <= ns.getHackingLevel() &&
                    ns.getServerMaxMoney(s) > 1),
        );

    const ps = psAll(ns);

    return (
        asTable(
            showedServers
                .map((hostname) => {
                    const srv = ns.getServer(hostname);
                    const srvPreppedMock = {...srv};
                    srvPreppedMock.hackDifficulty = srvPreppedMock.minDifficulty;
                    const minSec = ns.getServerMinSecurityLevel(hostname);
                    const curSec = ns.getServerSecurityLevel(hostname);
                    const isTargeted =
                        ps
                            .filter((p) => p.filename === HACK_SCRIPT || p.filename === HWGW_SCRIPT)
                            .filter((p) => p.args[0] === hostname).length > 0;
                    const data: any = {
                        host: hostname,
                        "money max": srv.moneyMax ? srv.moneyMax.toLocaleString("en-US") : "",
                        "money %":
                            srv.moneyAvailable && srv.moneyMax
                                ? asPercent(srv.moneyAvailable / srv.moneyMax)
                                : "",
                        "security %": asPercent(curSec / minSec),
                        RAM: srv.maxRam,
                        root: srv.hasAdminRights ? "yes" : "",
                        backdoor: srv.backdoorInstalled ? "yes" : "",
                        distance: distance[hostname],
                        reqHack: srv.requiredHackingSkill ?? "-",
                        targeted: isTargeted ? "x" : "",
                        prepped: isPrepared(ns, hostname) ? "x" : "",
                        score: calcSimpleScore(ns, srvPreppedMock),
                        score2: calcScoreLevelWeighted(ns, srvPreppedMock),
                        score3: calcScoreWIP(ns, 0.1, srvPreppedMock),
                    };
                    if (!showUnhackable) {
                        delete data.root;
                    }
                    return data;
                })
                .sort((a, b) => a.score - b.score),
        ) + `Showing ${showedServers.length} out of ${servers.length} servers.`
    );
}
