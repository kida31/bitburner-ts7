import { NS, ScriptArg } from "@ns";

type RunInfo = {
    script: string,
    args: ScriptArg[],
    threads: number,
}

const WEAKEN_SCRIPT = "scripts/weaken.js";
const HACK_SCRIPT = "scripts/hack.js";
const GROW_SCRIPT = "scripts/grow.js";

const DSEC_WEAKEN = 0.05
const DSEC_GROW = 0.004;
const DSEC_HACK = 0.002;

const HACK_TARGET_FRACTION = 0.20;

export function planBatch(ns: NS, target: string): RunInfo[] {
    const minDelayMs = 200;

    // How many hacking threads, assume single security fix
    const hackSecCost = ns.hackAnalyzeSecurity(1, target);
    if (hackSecCost > 0.05) {
        // TODO what if secCost greater than 1 weaken value
        throw Error("Implementation error. Security cost was higher than expected.");
    }
    const tHack = Math.floor(0.05 / hackSecCost);

    // Weaken1
    const tWeaken1 = 1;

    // Grow
    const stolenFraction = tHack * ns.hackAnalyze(target);
    const growthReq = 1.0 / (1.0 - stolenFraction);
    assert(growthReq > 1, "GrowthReq")
    const tGrow = Math.ceil(ns.growthAnalyze(target, growthReq));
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