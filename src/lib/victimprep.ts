import { NS, ProcessInfo } from "@ns";
import { FindAllServers } from "./find-all";
import { runOnCluster } from "./cluster";

const SLEEP_INTERVAL = 500;
const WEAKEN_SCRIPT = "scripts/weaken.js";
const GROW_SCRIPT = "scripts/grow.js"

function getPendingScripts(ns: NS, scriptName: string, target: string): ProcessInfo[] {
    const servers = FindAllServers(ns);
    const results = [];
    for (const s of servers) {
        results.push(...ns.ps(s))
    }

    return results
        .filter(r => r.filename == scriptName && r.args[0] === target);
}

function getPendingWeakens(ns: NS, target: string): ProcessInfo[] {
    return getPendingScripts(ns, WEAKEN_SCRIPT, target);
}

export async function prepareSecurity(ns: NS, target: string): Promise<void> {
    const minLevel = ns.getServerMinSecurityLevel(target);
    while (ns.getServerSecurityLevel(target) > minLevel) {
        ns.clearLog();
        const isDeltaWeaken = ns.getServerSecurityLevel(target) - minLevel;

        const processes = getPendingWeakens(ns, target);
        const pendingDeltaWeaken = processes
            .map((p) => 0.05 * p.threads)
            .reduce((total, val) => total + val, 0);

        ns.print(`${target}`)
        ns.print(`> ${processes.length} pending weaken processes against '${target}' (d=${pendingDeltaWeaken})`);
        ns.print(`> Needed weaken value: ${isDeltaWeaken}`)

        if (pendingDeltaWeaken >= isDeltaWeaken) {
        } else {
            const neededWeaken = isDeltaWeaken - pendingDeltaWeaken;
            const neededThreads = Math.ceil(neededWeaken / 0.05);

            ns.print(`Start weaken with thread=${neededThreads}`);
            // TODO: make smart threads:
            for (let index = 0; index < neededThreads; index++) {
                runOnCluster(ns, WEAKEN_SCRIPT, {
                    // threadOrOptions: neededThreads,
                    args: [target]
                })
            }
        }

        ns.print("Waiting...")
        await ns.sleep(SLEEP_INTERVAL);
    }

    const msg = `${target} is on ideal security state ${ns.getServerSecurityLevel(target)}/${minLevel}`;
    ns.print("SUCCESS ", msg);
    ns.tprint("SUCCESS ", msg);
}

export async function prepareGrowth(ns: NS, target: string): Promise<void> {
    const maxMoney = ns.getServerMaxMoney(target);

    while (ns.getServerMoneyAvailable(target) < maxMoney) {
        ns.clearLog();
        const currentMoney = Math.max(ns.getServerMoneyAvailable(target), 0.05 * maxMoney);
        const neededThreadsTotal = Math.ceil(ns.growthAnalyze(target, (maxMoney / currentMoney)));

        if (neededThreadsTotal > 5_000) {
            ns.tprint(`WARNING Exiting. Unexpectedly high number of threads needed: ${neededThreadsTotal}`);
            ns.exit();
        }

        const processes = getPendingScripts(ns, GROW_SCRIPT, target);
        const pendingGrowThreads = processes
            .map((p) => p.threads)
            .reduce((total, val) => total + val, 0);

        ns.print(`${target}`)
        ns.print(`> ${processes.length} pending grow processes on '${target}' (threads=${pendingGrowThreads})`);
        ns.print(`> Needed grow threads value: ${neededThreadsTotal}`)

        if (pendingGrowThreads >= neededThreadsTotal) {
            await ns.sleep(ns.getGrowTime(target) / 10);
        } else {
            const neededDelta = neededThreadsTotal - pendingGrowThreads;

            ns.print(`Start grow with thread=${neededDelta}`);
            try {
                // TODO: make smart threads:
                for (let index = 0; index < neededDelta; index++) {
                    const pid = runOnCluster(ns, WEAKEN_SCRIPT, {
                        // threadOrOptions: neededThreads,
                        args: [target]
                    })
                    if (pid === 0) {
                        throw Error("Failed to run. Try again later");
                    }
                }
            } catch (e) {
                ns.print("Busy servers possibly");
                await ns.sleep(ns.getGrowTime(target) / 10);
            }
        }

        ns.print("Waiting...")
        await ns.sleep(SLEEP_INTERVAL);
    }

    const msg = `${target} is on ideal growth state ${ns.getServerMoneyAvailable(target)}/${maxMoney}`;
    ns.print("SUCCESS ", msg);
    ns.tprint("SUCCESS ", msg);
}