import { NS, ProcessInfo } from "@ns";
import { execOnCluster, getCluster } from "./lib/cluster";
import { SHARE_SCRIPT } from "./lib/script-paths";
import { psAll } from "./lib/globalutils";
import { singleInstance } from "./lib/magic";
import { OverviewExtraData, OverviewExtra } from "./lib/terminal/overview-ext";
import { DotEnv } from "./lib/dotenv";

const DEFAULT_SHARED_RAM_F = 0.05;

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });

    ns.atExit(() => OverviewExtra.remove(ns, "share"));

    const baseCost = ns.getScriptRam(SHARE_SCRIPT);
    if (baseCost < 1) {
        throw Error("wtf u do");
    }

    const title = (() => {
        let i: number = 0;

        function get() {
            const tPending = getPendingThreads(ns);
            const ramPending = tPending * baseCost;
            const ramMax = getCluster(ns).ramMax;
            i++;
            i %= 4;
            return (
                `AutoShare` +
                ` x${ns.format.percent(ns.getSharePower(), 2)}` +
                ` t=${tPending} (${ns.format.percent(ramPending / ramMax, 1)}) ` +
                `${".".repeat(i)}`
            );
        }
        return { get };
    })();

    while (true) {
        const cluster = getCluster(ns);
        const ramFraction = DotEnv.getOrSet<number>(ns, "sharedRam", DEFAULT_SHARED_RAM_F);
        const threadsPlanned = (() => {
            const threadsIntended = (cluster.ramMax * ramFraction) / baseCost;
            const threadsRunning = getPendingThreads(ns);
            return Math.max(0, Math.floor(threadsIntended - threadsRunning));
        })();

        if (threadsPlanned > 0) {
            trySendScripts(threadsPlanned, ns);
        }

        await ns.sleep(1_000);

        ns.ui.setTailTitle(title.get());
        OverviewExtra.set<OverviewExtraData>(ns, "share", {
            rows: [["Share Mult.", ns.format.percent(ns.getSharePower(), 2)]],
        });
    }
}

function trySendScripts(threadsPlanned: number, ns: NS) {
    const pids = execOnCluster(ns, SHARE_SCRIPT, {
        threadOrOptions: threadsPlanned,
        allowPartial: true,
    });

    if (pids.length === 0) {
        return;
    }
    const psa = psAll(ns);
    const mappedProcesses = pids.map((pid) => {
        const prcs = psa.find((p) => p.pid === pid);
        if (!prcs) {
            throw Error("Could not find deployed share process. Orphaned? pid=" + pid);
        }
        return prcs;
    });
    const tCurrent = mappedProcesses.reduce((total, p) => total + p.threads, 0);
    ns.print(`SUCCESS Started ${tCurrent} share threads.`);
}

function getPendingScripts(ns: NS): ProcessInfo[] {
    return psAll(ns).filter((r) => r.filename == SHARE_SCRIPT);
}

function getPendingThreads(ns: NS): number {
    return getPendingScripts(ns).reduce((total, p) => total + p.threads, 0);
}
