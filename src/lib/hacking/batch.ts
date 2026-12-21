import { NS, ScriptArg } from "@ns";
import { WEAKEN_SCRIPT, HACK_SCRIPT, GROW_SCRIPT } from "../script-paths";
import { PortStorage } from "../portstorage";
import { DotEnv } from "../dotenv";

type RunInfo = {
    script: string;
    args: ScriptArg[];
    threads: number;
};

export const DSEC_WEAKEN = 0.05;
export const DSEC_GROW = 0.004;
export const DSEC_HACK = 0.002;

const DEFAULT_HACK_FRACTION = 0.05;
const MAX_THREADS_HACK = 10_000;

const CONFIG_KEY_MIN_DELAY = "minDelay";
const DEFAULT_MIN_DELAY = 200; // used when nothing in config

export function planBatch(
    ns: NS,
    target: string,
    hackFraction: number = DEFAULT_HACK_FRACTION,
): RunInfo[] {
    const minDelayMs = DotEnv.get<number>(ns, CONFIG_KEY_MIN_DELAY) ?? DEFAULT_MIN_DELAY;

    // How many hacking threads, assume single security fix
    const flatHackAmount = hackFraction * ns.getServerMaxMoney(target);
    const tHack = Math.ceil(ns.hackAnalyzeThreads(target, flatHackAmount)); // fraction by default
    if (tHack < 1) {
        throw Error("Unexpected. Less than or equal 1 hack thread planned. " + target);
    }
    if (tHack > MAX_THREADS_HACK) {
        ns.tprint("WARNING Very high thread count for hack=", tHack);
    }
    const hackSecCost = tHack * DSEC_HACK;

    // Weaken1
    const tWeaken1 = Math.ceil(hackSecCost / DSEC_WEAKEN);

    // Grow
    const stolenFraction = tHack * ns.hackAnalyze(target);
    const growthReq = 1.0 / (1.0 - stolenFraction);
    assert(growthReq > 1, "GrowthReq");
    const tGrow = Math.ceil(ns.growthAnalyze(target, growthReq) * 1.02); // affected by cores + 2% padding
    assert(tGrow > 0, "grow threads");

    // Weaken2
    const growSecCost = tGrow * DSEC_GROW;
    assert(growSecCost > 0, "grow sec cost " + growSecCost);
    const tWeaken2 = Math.ceil(growSecCost / DSEC_WEAKEN);

    // Timings
    const hTime = ns.getHackTime(target);
    const wTime = ns.getWeakenTime(target);
    const gTime = ns.getGrowTime(target);

    const cw1 = wTime; // Second
    const cw2 = cw1 + 2 * minDelayMs; // Fourth
    const ch = cw1 - minDelayMs; // First
    const cg = cw1 + minDelayMs; // Third

    const delayW1 = 0;
    const delayW2 = cw2 - wTime;
    const delayH = ch - hTime;
    const delayG = cg - gTime;

    // Validation
    assertPositiveNotZero(tGrow, "grow");
    assertPositiveNotZero(tWeaken1, "weaken1");
    assertPositiveNotZero(tWeaken2, "weaken2");
    assertPositiveNotZero(tHack, "hack");

    // Order should not matter with delays. Ordered manual delay start should sort themselves
    return [
        { script: WEAKEN_SCRIPT, args: [target, delayW1], threads: tWeaken1 },
        { script: WEAKEN_SCRIPT, args: [target, delayW2], threads: tWeaken2 },
        { script: HACK_SCRIPT, args: [target, delayH], threads: tHack },
        { script: GROW_SCRIPT, args: [target, delayG], threads: tGrow },
    ];
}

function assertPositiveNotZero(val: any, msg: string = "") {
    if (val === undefined) {
        throw Error("Expected value. Got undefined." + "\n" + msg);
    }
    if (val !== undefined && val > 0) {
    } else {
        throw Error("Expected value. Got: " + val + "\n" + msg);
    }
}

function assert(b: boolean, msg: string) {
    if (!b) {
        throw Error(msg);
    }
}

export function planGW(
    ns: NS,
    target: string,
    targetFraction: number = 1.0,
    cleanupSecurity: boolean = false,
): RunInfo[] {
    const minDelayMs = 200;

    ns.formulas.hacking.growPercent;
    // How much money we want to end up with (capped at maxMoney)
    const currentMoney = Math.max(ns.getServerMoneyAvailable(target), 1); // floor to avoid /0
    const maxMoney = ns.getServerMaxMoney(target);
    const desiredMoney = Math.min(maxMoney * targetFraction, maxMoney);

    if (currentMoney >= desiredMoney) {
        throw Error(
            `Target ${target} already at or above desired money (${currentMoney} >= ${desiredMoney})`,
        );
    }

    // Grow threads needed to reach desiredMoney
    const growthReq = desiredMoney / currentMoney;
    assert(growthReq > 1, "growthReq must be > 1");
    const tGrow = Math.ceil(ns.growthAnalyze(target, growthReq));
    assertPositiveNotZero(tGrow, "grow threads");

    // Weaken threads to compensate for the grow's security increase
    const growSecCost = tGrow * DSEC_GROW;
    const tWeaken2 = Math.ceil(growSecCost / DSEC_WEAKEN);
    assertPositiveNotZero(tWeaken2, "weaken2 threads");

    // Optional: extra weaken pass to first return security to minimum
    let tWeaken1 = 0;
    if (cleanupSecurity) {
        const secDelta = Math.max(
            0,
            ns.getServerSecurityLevel(target) - ns.getServerMinSecurityLevel(target),
        );
        tWeaken1 = Math.ceil(secDelta / DSEC_WEAKEN);
    }

    const gTime = ns.getGrowTime(target);
    const wTime = ns.getWeakenTime(target);

    const runs: RunInfo[] = [];

    if (tWeaken1 > 0) {
        // Three-phase: weaken1 (cleanup) → grow → weaken2 (post-grow fixup)
        const cw1 = wTime; // weaken1 lands at wTime
        const cg = cw1 + minDelayMs; // grow lands 200ms later
        const cw2 = cw1 + 2 * minDelayMs; // weaken2 lands 400ms after weaken1

        const delayW1 = 0;
        const delayG = cg - gTime;
        const delayW2 = cw2 - wTime;

        assert(delayG >= 0, `grow delay negative: ${delayG}`);
        assert(delayW2 >= 0, `weaken2 delay negative: ${delayW2}`);

        runs.push({ script: WEAKEN_SCRIPT, args: [target, delayW1], threads: tWeaken1 });
        runs.push({ script: GROW_SCRIPT, args: [target, delayG], threads: tGrow });
        runs.push({ script: WEAKEN_SCRIPT, args: [target, delayW2], threads: tWeaken2 });
    } else {
        // Two-phase: grow → weaken (weaken lands after grow so grow's
        // security bump is cleaned up, not the other way around)
        const cg = wTime; // grow lands at wTime
        const cw = cg + minDelayMs; // weaken lands 200ms after grow

        const delayG = cg - gTime;
        const delayW = cw - wTime;

        assert(delayG >= 0, `grow delay negative: ${delayG}`);
        assert(delayW >= 0, `weaken delay negative: ${delayW}`);

        runs.push({ script: WEAKEN_SCRIPT, args: [target, delayW], threads: tWeaken2 });
        runs.push({ script: GROW_SCRIPT, args: [target, delayG], threads: tGrow });
    }

    return runs;
}
