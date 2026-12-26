import { NS, RunOptions, ScriptArg } from "@ns";
import { WEAKEN_SCRIPT, HACK_SCRIPT, GROW_SCRIPT } from "../script-paths";
import { DotEnv } from "../dotenv";
import { execOnCluster } from "../cluster";
import { assertTrue } from "../assertions";

type RunInfo = {
    script: string;
    args: ScriptArg[];
    threads: number;
    options?: RunOptions; // includes thread count
};

export const DSEC_WEAKEN = 0.05;
export const DSEC_GROW = 0.004;
export const DSEC_HACK = 0.002;

const DEFAULT_HACK_FRACTION = 0.05;
const MAX_THREADS_HACK = 10_000;

const CONFIG_KEY_MIN_DELAY = "minDelay";
const DEFAULT_MIN_DELAY = 200; // used when nothing in config

export function planHWGW(
    ns: NS,
    target: string,
    hackFraction: number = DEFAULT_HACK_FRACTION,
): RunInfo[] {
    const minDelayMs = DotEnv.get<number>(ns, CONFIG_KEY_MIN_DELAY) ?? DEFAULT_MIN_DELAY;
    if (typeof minDelayMs !== "number") {
        throw Error("minDelay is not a number");
    }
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
        // revert to w1, w2, h, g if it fails for delay=0
        {
            script: HACK_SCRIPT,
            args: [target, delayH],
            threads: tHack,
            options: { temporary: true, threads: tHack },
        },
        { script: WEAKEN_SCRIPT, args: [target, delayW1], threads: tWeaken1 },
        { script: GROW_SCRIPT, args: [target, delayG], threads: tGrow },
        { script: WEAKEN_SCRIPT, args: [target, delayW2], threads: tWeaken2 },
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
    targetGrowth: number = 1.001,
    efficientGrow: boolean = true, // efficient vs exact grow. efficient might need to much ram at the beginning
): RunInfo[] {
    const minDelayMs: number = DotEnv.get<number>(ns, CONFIG_KEY_MIN_DELAY) ?? DEFAULT_MIN_DELAY;

    // How much money we want to end up with (capped at maxMoney)
    const currentMoney = Math.max(ns.getServerMoneyAvailable(target), 1); // max to avoid /0
    const maxMoney = ns.getServerMaxMoney(target);
    const desiredMoney = Math.min(currentMoney * targetGrowth, maxMoney);

    // Grow threads needed to reach desiredMoney
    const growthReq = desiredMoney / currentMoney;
    assert(growthReq >= 1, "growthReq must be > 1");
    const tGrow = (() => {
        const exactVal = Math.ceil(ns.growthAnalyze(target, growthReq));
        if (efficientGrow) {
            return Math.max(12, exactVal); // weaken to grow is 1:12.5 ratio. ALternative, round up to 25
        } else {
            return exactVal;
        }
    })();

    assertPositiveNotZero(tGrow, "grow threads");

    // Weaken threads to compensate for the grow's security increase
    const growSecCost = tGrow * DSEC_GROW;
    const tWeaken = Math.ceil(growSecCost / DSEC_WEAKEN);
    assertPositiveNotZero(tWeaken, "weaken2 threads");

    // Optional: extra weaken pass to first return security to minimum
    const gTime = ns.getGrowTime(target);
    const wTime = ns.getWeakenTime(target);

    const runs: RunInfo[] = [];

    // Two-phase: grow → weaken (weaken lands after grow so grow's
    // security bump is cleaned up, not the other way around)
    const cw = wTime + minDelayMs; // weaken lands after a delay for safety
    const cg = cw - minDelayMs; // grow lands at wTime - delay

    const delayW = cw - wTime; // just the minDelay
    const delayG = cg - gTime; // should be 0

    assert(floatGt(delayG, 0), `grow delay greater 0: ${delayG}`);
    assert(floatEq(delayW, minDelayMs), `weaken delay greater than expected min: ${delayW}`);
    assert(
        floatEq(wTime + minDelayMs - minDelayMs, wTime),
        "mindelay wrong operation. Expected arithmetic equality.",
    );

    runs.push({ script: GROW_SCRIPT, args: [target, delayG], threads: tGrow });
    runs.push({ script: WEAKEN_SCRIPT, args: [target, delayW], threads: tWeaken });
    return runs;
}

const EPSILON = 1e-9;
export const floatEq = (a: number, b: number): boolean => Math.abs(a - b) < EPSILON;
export const floatNEq = (a: number, b: number): boolean => !floatEq(a, b);
export const floatGt = (big: number, small: number): boolean => big - small > EPSILON;
export const floatLt = (small: number, big: number): boolean => floatGt(big, small);
export const floatGtEq = (big: number, smallish: number): boolean => !floatLt(smallish, big);
export const floatLtEq = (small: number, bigish: number): boolean => !floatGt(bigish, small);

/** Run all or cancel pending ones if some failed */
export function execTransaction(ns: NS, plan: RunInfo[]) {
    assertValidPlan(plan);

    const results = plan.map((p) =>
        execOnCluster(ns, p.script, {
            threadOrOptions: p.options ?? p.threads,
            args: p.args,
        }),
    );

    if (results.flat().length === 0) {
        // Nothing ran.
        return [];
    }

    if (results.some((arr) => arr.length === 0)) {
        const pids = results.flat();
        ns.print(
            `Some failed to start. Cancelling pending (${pids.length})... (waiting ${1000 / 1000}s)`,
        );
        for (const pid of pids) {
            ns.kill(pid);
        }
        return [];
    }

    return results;
}

function assertValidPlan(plan: RunInfo[]) {
    for (const p of plan) {
        assertTrue(p.threads > 0, "Thread count must be greater than 0.");
    }
}

export function reprInfo(obj: RunInfo): string {
    const sType = { HACK_SCRIPT: "H", WEAKEN_SCRIPT: "W", GROW_SCRIPT: "G" }[obj.script];
    return `${sType}(t=${obj.threads}, args=${obj.args})`;
}
