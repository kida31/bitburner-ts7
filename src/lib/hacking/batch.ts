import { NS, ScriptArg } from "@ns";

type RunInfo = {
    script: string,
    args: ScriptArg[],
    threads: number,
}

export const WEAKEN_SCRIPT = "scripts/weaken.js";
export const HACK_SCRIPT = "scripts/hack.js";
export const GROW_SCRIPT = "scripts/grow.js";

export const DSEC_WEAKEN = 0.05
export const DSEC_GROW = 0.004;
export const DSEC_HACK = 0.002;

const HACK_TARGET_FRACTION = 0.50;
const MAX_THREADS_HACK = 10_000;

export function planBatch(ns: NS, target: string): RunInfo[] {
    const minDelayMs = 200;

    // How many hacking threads, assume single security fix
    const flatHackAmount = HACK_TARGET_FRACTION * ns.getServerMaxMoney(target);
    const tHack = Math.floor(ns.hackAnalyzeThreads(target, flatHackAmount)); // fraction by default
    if (tHack <= 1) {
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
    assert(growthReq > 1, "GrowthReq")
    const tGrow = Math.ceil(ns.growthAnalyze(target, growthReq)); // affected by cores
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
    assertPositiveNotZero(tHack), "hack";

    // Order should not matter with delays. Ordered manual delay start should sort themselves
    return [
        { script: WEAKEN_SCRIPT, args: [target, delayW1], threads: tWeaken1 },
        { script: WEAKEN_SCRIPT, args: [target, delayW2], threads: tWeaken2 },
        { script: HACK_SCRIPT, args: [target, delayH], threads: tHack },
        { script: GROW_SCRIPT, args: [target, delayG], threads: tGrow },
    ]
}

function assertPositiveNotZero(val: any, msg: string = "") {
    if (val === undefined) {
        throw Error("Expected value. Got undefined." + "\n" + msg)
    }
    if (val !== undefined && val > 0) {

    } else {
        throw Error("Expected value. Got: " + val + "\n" + msg)
    }
}


function assert(b: boolean, msg: string) {
    if (!b) {
        throw Error(msg)
    }
}