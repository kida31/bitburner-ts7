import { NS, Player, ProcessInfo, Server } from "@ns";
import { psAll, scanAll } from "./globalutils";
import { execOnCluster } from "./cluster";
import { DSEC_GROW, DSEC_HACK, DSEC_WEAKEN, execTransaction, planGW } from "./hacking/batch";
import { GROW_SCRIPT, HACK_SCRIPT, WEAKEN_SCRIPT } from "./script-paths";

const SLEEP_INTERVAL = 500;

function getPendingScripts(ns: NS, scriptName: string, target: string): ProcessInfo[] {
    const servers = scanAll(ns);
    const results = [];
    for (const s of servers) {
        results.push(...ns.ps(s));
    }

    return results.filter((r) => r.filename == scriptName && r.args[0] === target);
}

function getPendingWeakens(ns: NS, target: string): ProcessInfo[] {
    return getPendingScripts(ns, WEAKEN_SCRIPT, target);
}

export function calcDesirabilityHeuristic(ns: NS, s: Server, p: Player): number {
    const pHackLv = ns.getHackingLevel();
    if (s.requiredHackingSkill === undefined || s.requiredHackingSkill > p.skills.hacking) {
        return 0;
    }

    const weakenRam = ns.getScriptRam(WEAKEN_SCRIPT);
    const weakenTime = ns.getWeakenTime(s.hostname);
    ns.formulas.hacking.weakenTime(s, p);

    return 0;
    // if (s.)
    //         .map(s => ns.getServer(s))
    //         .filter(s => s.hostname !== "home" && !s.purchasedByPlayer)
    //         .filter(s => (s.requiredHackingSkill ?? 0) < player.skills.hacking && s.hasAdminRights)
    //         .filter(s => !isPrepared(ns, s.hostname))
    //         .filter(s => {
    //             const wt = Math.ceil(ns.getWeakenTime(s.hostname));
    //             const dSec = ns.getServerSecurityLevel(s.hostname) - ns.getServerMinSecurityLevel(s.hostname);
    //             const tWeaken = dSec / 0.05;
    //             if (tWeaken > tMax) {
    //                 ns.tprint(`${s.hostname} > Skipped due to high weaken threads (thd=${tWeaken}) `)
    //                 return false;
    //             }

    //             if (wt > MAX_WEAKEN_TIME_PATIENCE_MS) {
    //                 ns.tprint(`${s.hostname} > Skipped due to long weaken time (t=${wt / 1000}s) `)
    //                 return false;
    //             } else {
    //                 return true;
    //             }
}

/** Running full weaken until minimum is viable */
export async function prepareSecurity(ns: NS, target: string): Promise<void> {
    const minLevel = ns.getServerMinSecurityLevel(target);
    while (ns.getServerSecurityLevel(target) > minLevel + 0.05) {
        const isDeltaSec = ns.getServerSecurityLevel(target) - minLevel;

        // pending threads
        const pWT = getPendingScripts(ns, WEAKEN_SCRIPT, target)
            .map((p) => p.threads)
            .reduce((total, val) => total + val, 0);
        const pGT = getPendingScripts(ns, GROW_SCRIPT, target)
            .map((p) => p.threads)
            .reduce((total, val) => total + val, 0);
        const pHT = getPendingScripts(ns, HACK_SCRIPT, target)
            .map((p) => p.threads)
            .reduce((total, val) => total + val, 0);

        const pendingDeltaSec = pWT * DSEC_WEAKEN - pGT * DSEC_GROW - pHT * DSEC_HACK;

        const futureDeltaSec = isDeltaSec - pendingDeltaSec;

        ns.print(`${target}`);
        ns.print(`> ${pWT} pending weaken processes against '${target}' (dSec=${pendingDeltaSec})`);
        ns.print(`> Needed weaken value: ${isDeltaSec}`);

        if (pendingDeltaSec >= isDeltaSec && isDeltaSec > 0.05) {
            await ns.sleep(ns.getWeakenTime(target) / 10);
        } else {
            const neededWeaken = isDeltaSec - pendingDeltaSec;
            const neededThreads = Math.ceil(neededWeaken / 0.05);

            ns.print(`Start weaken with thread=${neededThreads}`);
            const runRes = execOnCluster(ns, WEAKEN_SCRIPT, {
                threadOrOptions: neededThreads,
                args: [target],
                allowPartial: true,
            });
            if (runRes.length > 0) {
                ns.print("Waiting weaken time s: ", ns.getWeakenTime(target) / 1000);
                await ns.sleep(ns.getWeakenTime(target));
            }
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
    return isSec < minSec + 0.05;
}

export function isMaxGrowth(ns: NS, target: string): boolean {
    const mMax = ns.getServerMaxMoney(target);
    return mMax > 10 && ns.getServerMoneyAvailable(target) > mMax * 0.99;
}

export function isPrepared(ns: NS, target: string): boolean {
    const hackable =
        ns.hasRootAccess(target) && ns.getServerRequiredHackingLevel(target) < ns.getHackingLevel();
    return isMinSec(ns, target) && isMaxGrowth(ns, target) && hackable;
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
        ns.print("Preparing security pre-growth");
        await prepareSecurity(ns, target);

        const currentMoney = Math.max(ns.getServerMoneyAvailable(target), 0.05 * maxMoney);
        const neededThreadsTotal = Math.ceil(ns.growthAnalyze(target, maxMoney / currentMoney));

        if (neededThreadsTotal > 10_000) {
            ns.tprint(`WARNING Unexpectedly high number of threads needed: ${neededThreadsTotal}`);
        }

        const processes = getPendingScripts(ns, GROW_SCRIPT, target);
        const pendingGrowThreads = processes
            .map((p) => p.threads)
            .reduce((total, val) => total + val, 0);

        ns.print(`${target}`);
        ns.print(
            `> ${processes.length} pending grow processes on '${target}' (threads=${pendingGrowThreads})`,
        );
        ns.print(`> Needed grow threads value: ${neededThreadsTotal}`);

        if (pendingGrowThreads >= neededThreadsTotal) {
            await ns.sleep(ns.getGrowTime(target) / 10);
        } else {
            let todoGrowThreads = neededThreadsTotal - pendingGrowThreads;

            ns.print(`Start grow with thread=${todoGrowThreads}`);
            while (todoGrowThreads > 0) {
                const plan = planGW(ns, target);
                const pids = await execTransaction(ns, plan);
                ns.print(plan.map((p) => JSON.stringify(p)).join("\n"));
                // const runRes = execOnCluster(ns, GROW_SCRIPT, { threadOrOptions: todoGrowThreads, args: [target], allowPartial: true });
                if (pids.length === 0) {
                    ns.print("Busy servers possibly");
                    await ns.sleep(ns.getGrowTime(target) / 10);
                    break;
                }
                const newGrowT = plan.find((p) => p.script === GROW_SCRIPT)?.threads ?? 0;
                if (!newGrowT) {
                    ns.tprint("ERROR");
                } else {
                    ns.print("+t=", newGrowT);
                    todoGrowThreads -= newGrowT;
                }
            }
            ns.print("Waiting grow time s: ", ns.getGrowTime(target) / 1000);
            await ns.sleep(ns.getGrowTime(target));
        }

        ns.print("Waiting...");
        await ns.sleep(SLEEP_INTERVAL);
    }

    const msg = `${target} is on ideal growth state ${ns.getServerMoneyAvailable(target)}/${maxMoney}`;
    ns.print("SUCCESS ", msg);
}
