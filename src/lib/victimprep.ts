import { NS, ProcessInfo } from "@ns";
import { scanAll } from "./globalutils";
import { runOnCluster } from "./cluster";

const SLEEP_INTERVAL = 500;
const WEAKEN_SCRIPT = "scripts/weaken.js";
const GROW_SCRIPT = "scripts/grow.js"

function getPendingScripts(ns: NS, scriptName: string, target: string): ProcessInfo[] {
    const servers = scanAll(ns);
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

/** Running full weaken until minimum is viable */
export async function prepareSecurity(ns: NS, target: string): Promise<void> {
    const minLevel = ns.getServerMinSecurityLevel(target);
    while (ns.getServerSecurityLevel(target) > minLevel) {
        const isDeltaWeaken = ns.getServerSecurityLevel(target) - minLevel;

        const processes = getPendingWeakens(ns, target);
        const pendingDeltaWeaken = processes
            .map((p) => 0.05 * p.threads)
            .reduce((total, val) => total + val, 0);

        ns.print(`${target}`)
        ns.print(`> ${processes.length} pending weaken processes against '${target}' (d=${pendingDeltaWeaken})`);
        ns.print(`> Needed weaken value: ${isDeltaWeaken}`)

        if (pendingDeltaWeaken >= isDeltaWeaken) {
            await ns.sleep(ns.getWeakenTime(target) / 10);
        } else {
            const neededWeaken = isDeltaWeaken - pendingDeltaWeaken;
            const neededThreads = Math.ceil(neededWeaken / 0.05);

            ns.print(`Start weaken with thread=${neededThreads}`);

            let todo = neededThreads;
            // TODO: make smart threads:
            while (todo > 0) {
                for (let m = 8; m > 0; m--) {
                    let t = Math.min(2 ** m, todo);
                    const runRes = runOnCluster(ns, WEAKEN_SCRIPT, { threadOrOptions: t, args: [target] });
                    if (0 < runRes) {
                        todo -= t;
                        break;
                    }
                }
            }
            ns.print("Waiting weaken time ms: ", ns.getWeakenTime(target));
            await ns.sleep(ns.getWeakenTime(target));
        }

        await ns.sleep(SLEEP_INTERVAL);
    }

    const msg = `${target} is on ideal security state ${ns.getServerSecurityLevel(target)}/${minLevel}`;
    ns.print("SUCCESS ", msg);
}

// Running full growth until max is not valid. Needs to combine with weaken

export function isMinSec(ns: NS, target: string): boolean {
    const minSec = ns.getServerMinSecurityLevel(target);
    const isSec = ns.getServerSecurityLevel(target);
    return isSec < (minSec + 0.05);
}

export function isMaxGrowth(ns: NS, target: string): boolean {
    return ns.getServerMoneyAvailable(target) > ns.getServerMaxMoney(target) * 0.99;
}

export function isPrepared(ns: NS, target: string): boolean {
    return isMinSec(ns, target) && isMaxGrowth(ns, target);
}

export function getPrepHeuristic(ns: NS, target: string): number {
    const minSec = ns.getServerMinSecurityLevel(target);
    const curSec = ns.getServerSecurityLevel(target);

    const maxMoney = ns.getServerMaxMoney(target);
    const curMoney = ns.getServerMoneyAvailable(target);

    // Security: 100% at minimum, gradually decreases as security rises.
    // A difference of 3 gives approximately 90%.
    const secScore = Math.exp(-(curSec - minSec) * 0.035);

    // Money: directly proportional to available money.
    const moneyScore = maxMoney > 0 ? curMoney / maxMoney : 1;

    return Math.max(0, Math.min(1, secScore * moneyScore));
}

// Full growth is not viable because security makes growth process longer. Only grow on min sec
export async function prepareGrowth(ns: NS, target: string): Promise<void> {
    const maxMoney = ns.getServerMaxMoney(target);

    while (ns.getServerMoneyAvailable(target) < maxMoney) {
        ns.print("Preparing security pre-growth")
        await prepareSecurity(ns, target);

        const currentMoney = Math.max(ns.getServerMoneyAvailable(target), 0.05 * maxMoney);
        const neededThreadsTotal = Math.ceil(ns.growthAnalyze(target, (maxMoney / currentMoney)));

        if (neededThreadsTotal > 5_000) {
            ns.tprint(`WARNING Unexpectedly high number of threads needed: ${neededThreadsTotal}`);
            // ns.exit();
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
                let todo = neededDelta;
                while (todo > 0) {
                    let didNothing = true;
                    for (let m = 8; m > 0; m--) {
                        let t = Math.min(2 ** m, todo);
                        const runRes = runOnCluster(ns, GROW_SCRIPT, { threadOrOptions: t, args: [target] });
                        if (0 < runRes) {
                            todo -= t;
                            didNothing = false;
                            break;
                        }
                    }
                    if (didNothing) {
                        throw Error("Failed to run. Try again later");
                    }
                }
                ns.print("Waiting grow time ms: ", ns.getGrowTime(target));
                await ns.sleep(ns.getGrowTime(target));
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
}