import { NS } from "@ns";
import { FindPaths, psAll, scanAll } from "./lib/globalutils";
import { asTable } from "./lib/terminal/pretty";
import { HACK_SCRIPT, HWGW_SCRIPT } from "./lib/script-paths";
import {
    calcExpEndGame,
    calcMPFperSecond,
    isPrepared,
    isTargetCandidate,
    createPreppedMock,
    calcMPFRaw,
} from "./lib/hacking/targeting";
import { runLogApp } from "./lib/terminal/cli";
import { singleInstance } from "./lib/magic";
import { calcScoreLevelWeighted, calcScoreWIP, calcSimpleScore } from "./lib/hacking/targeting";

export async function main(ns: NS): Promise<void> {
    const data = ns.flags([
        ["maxDistance", -1], // hops away
        ["d", -1],
        ["all", false], // overrides all other filters. Show all.
        ["a", false],
        ["h", false], // hold
    ]);
    const showAll: boolean = data.all || data.a;
    const maxDistance: number = Math.max(data.maxDistance, data.d, showAll ? 999 : -1);
    const holdThat: boolean = data.h;

    ns.disableLog("ALL");
    if (holdThat) {
        await singleInstance(ns, "force");
        await runLogApp(ns, {
            getContent: async () => GScanTable({ ns, maxDistance, showAll }),
            getTitle: async () => "gscan",
        });
    } else {
        ns.tprint("INFO\n" + GScanTable({ ns, maxDistance, showAll }));
    }
}

function GScanTable({
    ns,
    maxDistance,
    showAll,
}: {
    ns: NS;
    // allOverride: boolean,
    maxDistance: number;
    showAll: boolean;
}) {
    const servers = Array.from(scanAll(ns));
    const asPercent = (f: number, prec: number = 1) => `${(f * 100).toFixed(prec)}%`;

    const paths = FindPaths(ns, "home");
    const distance = Object.fromEntries(paths.map((p) => [p.destination, p.path.length - 1]));

    const showedServers = servers
        .sort((a, b) => distance[a] - distance[b])
        .filter((s) => maxDistance < 0 || distance[s] < maxDistance)
        .filter(
            (s) =>
                showAll ||
                isTargetCandidate(ns.getServer(s), { skills: { hacking: ns.getHackingLevel() } }),
        );

    const ps = psAll(ns);

    return (
        asTable(
            showedServers
                .map((hostname) => {
                    const srv = ns.getServer(hostname);
                    const srvMock = createPreppedMock(srv);
                    const minSec = ns.getServerMinSecurityLevel(hostname);
                    const curSec = ns.getServerSecurityLevel(hostname);
                    const isTargeted =
                        ps
                            .filter((p) => p.filename === HACK_SCRIPT || p.filename === HWGW_SCRIPT)
                            .filter((p) => p.args[0] === hostname).length > 0;
                    const data: any = {
                        host: hostname,
                        "money max": srv.moneyMax ? ns.format.money(srv.moneyMax) : "",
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
                        prepped: isPrepared(srv) ? "x" : "",
                        // score: calcSimpleScore(ns, srvMock),
                        // score2: calcScoreLevelWeighted(ns, srvMock),
                        // score3: calcScoreWIP(ns, 0.1, srvPreppedMock),
                        'scoreMPF/s': calcMPFperSecond(ns, srvMock),
                        'scoreMPF': calcMPFRaw(ns, srvMock),
                        exp: calcExpEndGame(ns, srvMock, ns.getPlayer()),
                    };
                    if (!showAll) {
                        delete data.root;
                    }
                    return data;
                })
                .sort((a, b) => a.scoreMPF - b.scoreMPF),
        ) + `Showing ${showedServers.length} out of ${servers.length} servers.`
    );
}
