import { NS, Player, ProcessInfo } from "@ns";
import { psAll, scanAll } from "./globalutils";
import { execOnCluster } from "./cluster";
import { DSEC_GROW, DSEC_HACK, DSEC_WEAKEN, execTransaction, planGW } from "./hacking/batch";
import { GROW_SCRIPT, HACK_SCRIPT, WEAKEN_SCRIPT } from "./script-paths";
import { assertIsTargetCandidate, growThreads, TargetCandidate } from "./hacking/targeting";
import { assertTrue } from "./assertions";

const SLEEP_INTERVAL = 500;
const RETRY_DELAY = 1_000;

function getPendingScripts(ns: NS, scriptName: string, target: string): ProcessInfo[] {
    return psAll(ns).filter((r) => r.filename == scriptName && r.args[0] === target);
}

function getPendingThreads(ns: NS, scriptName: string, target: string): number {
    return getPendingScripts(ns, scriptName, target).reduce((total, p) => total + p.threads, 0);
}

/** Running full weaken until minimum is viable */
export async function prepareSecurity(ns: NS, target: string): Promise<void> {
    const minLevel = ns.getServerMinSecurityLevel(target);
    while (ns.getServerSecurityLevel(target) > minLevel + 0.05) {
        const dSecCurrent = ns.getServerSecurityLevel(target) - minLevel;

        // pending threads
        const wtPending = getPendingThreads(ns, WEAKEN_SCRIPT, target);
        const gtPending = getPendingThreads(ns, GROW_SCRIPT, target);
        const htPending = getPendingThreads(ns, HACK_SCRIPT, target);

        const dSecPending = wtPending * DSEC_WEAKEN - gtPending * DSEC_GROW - htPending * DSEC_HACK;

        ns.print(`${target}`);
        ns.print(
            `> ${wtPending} pending weaken processes against '${target}' (dSec=${dSecPending})`,
        );
        ns.print(`> Needed weaken value: ${dSecCurrent}`);

        if (dSecPending >= dSecCurrent || dSecCurrent < 0.05) {
            // _will_ be at min security or neglible security
            await ns.sleep(ns.getWeakenTime(target) / 10);
            continue;
        }

        const dSecNeeded = dSecCurrent - dSecPending;
        const wtNeeded = Math.ceil(dSecNeeded / 0.05);

        ns.print(`Deploy weaken thread=${wtNeeded} or best effort.`);
        const response = execOnCluster(ns, WEAKEN_SCRIPT, {
            threadOrOptions: wtNeeded,
            args: [target],
            allowPartial: true,
        });

        if (response.length === 0) {
            // Server busy
            await ns.sleep(RETRY_DELAY);
            continue;
        }

        const wTime = ns.getWeakenTime(target);
        ns.print("Waiting weaken time:", ns.format.time(wTime));
        await ns.sleep(wTime);
    }

    ns.print(
        `SUCCESS ${target} is on ideal security state ${ns.getServerSecurityLevel(target)}/${minLevel}`,
    );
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

export function calcPreppedHeuristic(ns: NS, target: string): number {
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
export async function prepareGrowth(ns: NS, targetName: string): Promise<void> {
    const maxMoney = ns.getServerMaxMoney(targetName);
    assertIsTargetCandidate(ns.getServer(targetName));

    while (ns.getServerMoneyAvailable(targetName) < maxMoney) {
        try {
            await waitTimeout(ns, () => isMinSec(ns, targetName), 30 * 1000);
        } catch (e) {
            ns.print("ERROR Server did not get to minimum security in time:\n" + e);
        }

        const server = ns.getServer(targetName);
        assertIsTargetCandidate(server);
        const tGrTotal = calcRequiredGrowthThreads(ns, server);

        if (tGrTotal > 10_000) {
            ns.tprint(
                `WARNING Unexpectedly high number of threads needed: ${tGrTotal} for '${targetName}'`,
            );
        }

        const tGrPending = getPendingThreads(ns, GROW_SCRIPT, targetName);

        ns.print(
            `INFO ${targetName}\n` +
                `> Pending grow processes on '${targetName}' (threads=${tGrPending})\n` +
                `> Needed grow threads value: ${tGrTotal}`,
        );

        if (tGrPending >= tGrTotal) {
            // Already have enough 'grow's waiting to finish
            ns.print("Waiting for grow threads to finish.");
            const delay = Math.max(ns.getGrowTime(targetName) / 10, SLEEP_INTERVAL); // Wait arbitrary time
            await ns.sleep(delay);
            continue;
        }

        const tGrNeeded = tGrTotal - tGrPending;

        ns.print(`Start grow with thread=${tGrNeeded}`);
        const success = await tryDispatchGWs(tGrNeeded, ns, targetName);

        if (!success) {
            // Retry in a bit
            await ns.sleep(RETRY_DELAY);
            continue;
        }

        // New grow started. Wait at least that time.
        ns.print(`Waiting grow time: `, ns.format.time(ns.getGrowTime(targetName)));
        await ns.sleep(ns.getGrowTime(targetName));
    }

    ns.print(
        `SUCCESS '${targetName}' is on max growth ${ns.format.money(ns.getServerMoneyAvailable(targetName))}/${ns.format.money(maxMoney)}`,
    );
}

/**  Tries to dispatch enough GW batches.
 * Returns whether sufficient batches have been deployed. */
async function tryDispatchGWs(tGrNeeded: number, ns: NS, target: string): Promise<boolean> {
    while (tGrNeeded > 0) {
        const plan = planGW(ns, target);
        const pids = await execTransaction(ns, plan);

        ns.print(plan.map((p) => JSON.stringify(p)).join("\n"));

        if (pids.length === 0) {
            return false; // Failed to dispatch all
        }

        const tNew = plan.find((p) => p.script === GROW_SCRIPT)?.threads ?? 0;

        assertTrue(tNew > 0, "Expected grow threads to have started, received none or 0");

        ns.print(`tGrow +${tNew}`);
        tGrNeeded -= tNew;
    }
    return true;
}

async function waitTimeout(ns: NS, predicate: () => boolean, timeoutMs: number): Promise<void> {
    const start = performance.now();
    const msSince = () => performance.now() - start;
    while (msSince() < timeoutMs) {
        if (predicate()) {
            return;
        }
        await ns.sleep(50);
    }
    throw Error("Timed out.");
}

export function calcRequiredGrowthThreads(
    ns: NS,
    server: TargetCandidate,
    player?: Player,
): number {
    const resolvedPlayer = player ?? ns.getPlayer();
    const threads = growThreads(ns, server, resolvedPlayer, server.moneyMax);
    return Math.ceil(threads);
}
