/**
 * Helpers for targeting logic. Most functions use "server" over hostname to allow mocking and player data. e.g. pretend a server is fully prepped
 */
import { NS, Player, Server } from "@ns";

// Money per security * time
export function calcSimpleScore(ns: NS, server: Server, player?: Player): number {
    const player_ = player ?? ns.getPlayer();

    if (server.moneyMax === undefined || server.minDifficulty === undefined) return 0;

    const maxMoney = server.moneyMax;
    const minSecurity = server.minDifficulty;
    const hackTimeMs = hackTime(ns, server, player_);

    return maxMoney / (minSecurity * hackTimeMs);
}

export function calcScoreLevelWeighted(ns: NS, server: Server, player?: Player): number {
    const player_ = player ?? ns.getPlayer();

    if (server.requiredHackingSkill === undefined) return 0;

    const rLvl = server.requiredHackingSkill * 2;
    const pLvl = player_.skills.hacking;

    const weight = clamp(remap(pLvl, rLvl, rLvl * 2, 0.5, 1.0), 0, 1);
    return calcSimpleScore(ns, server) * weight;
}

export function calcMPFperSecond(ns: NS, server: Server, player?: Player) {
    if (player === undefined) player = ns.getPlayer();

    let money = server.moneyMax!;
    let probHack = hackChance(ns, server, player);
    let time = hackTime(ns, server, player);
    let fraction = hackPercent(ns, server, player);

    return (money * probHack * fraction) / time;
}

export function calcMPFRaw(ns: NS, server: Server, player?: Player) {
    if (player === undefined) player = ns.getPlayer();

    let money = server.moneyMax!;
    let probHack = hackChance(ns, server, player);
    let fraction = hackPercent(ns, server, player);

    return money * probHack * fraction;
}

export function calcScoreEndGame(ns: NS, server: Server, player: Player) {
    let money = server.moneyMax!;
    let probHack = hackChance(ns, server, player);
    return probHack * money;
}

export function calcExpEndGame(ns: NS, server: Server, player: Player) {
    const expPerThread = isFormulasUnlocked(ns)
        ? ns.formulas.hacking.hackExp(server, player)
        : calculateHackingExpGain(server, player);
    const hTime = hackTime(ns, server, player);
    return (expPerThread / hTime) * 100; // scoring easier to read
}

/** Hack EXP Per thread */
function calculateHackingExpGain(server: Server, player: Player): number {
    const baseDifficulty = server.baseDifficulty;
    if (!baseDifficulty) return 0;
    const baseExpGain = 3;
    const diffFactor = 0.3;
    let expGain = baseExpGain;
    expGain += baseDifficulty * diffFactor;
    return expGain * player.mults.hacking_exp; // omitted: bitnode multiplier
}

// Calculate hack percent for one thread. (Ex: 0.25 would steal 25% of the server's current value.)
export function hackPercent(ns: NS, server: Server, player: Player) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.hackPercent(server, player);
    }
    return ns.hackAnalyze(server.hostname);
}

export function calcScoreWIP(
    ns: NS,
    s: number,
    server: Server,
    cores: number = 1,
    player?: Player,
) {
    const player_ = player ?? ns.getPlayer();
    /*
    H = round(s/hackPercent)
    G = ceil(1.01·growThreads(k, M, M(1−s), M))
    W1 = ceil(1.02·0.002·H/weakenEffect)
    W2 = ceil(1.02·0.004·G/weakenEffect)
    Income E = c·s·M;
    RAM-seconds R = t_h·(1.7H + 1.75·3.2·G + 1.75·4·W). 
    */

    const p = hackPercent(ns, server, player_);
    const maxMoney = server.moneyMax as number;
    const c = hackChance(ns, server, player_);
    const t_h = hackTime(ns, server, player_);

    const H = Math.round(s / p);
    const G = Math.ceil(1.01 * growThreads(ns, server, player_, maxMoney));
    const W1 = Math.ceil((1.02 * 0.002 * H) / weakenEffect(ns, 1, cores));
    const W2 = Math.ceil((1.02 * 0.004 * G) / weakenEffect(ns, 1, cores));
    const E = c * s * maxMoney;
    const R = t_h * 1.75 * (H + 3.2 * G + 4 * (W1 + W2));
    return E / R;
}

export function remap(value: number, inMin: number, inMax: number, outMin: number, outMax: number) {
    return outMin + ((value - inMin) * (outMax - outMin)) / (inMax - inMin);
}

export function clamp(value: number, lower: number, upper: number): number {
    return Math.max(Math.min(value, upper), lower);
}

const isFormulasUnlocked = (ns: NS) => ns.fileExists("Formulas.exe");

export function growThreads(ns: NS, server: Server, player: Player, targetMoney: number) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.growThreads(server, player, targetMoney);
    } else {
        const multi = targetMoney / Math.max(server.moneyAvailable!, 0.01 * targetMoney);
        return ns.growthAnalyze(server.hostname, multi);
    }
}

function weakenEffect(ns: NS, threads: number, cores: number) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.weakenEffect(threads, cores);
    } else {
        return ns.weakenAnalyze(threads, cores);
    }
}

function hackChance(ns: NS, server: Server, player: Player) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.hackChance(server, player);
    } else {
        return ns.hackAnalyzeChance(server.hostname);
    }
}

function hackTime(ns: NS, server: Server, player: Player) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.hackTime(server, player);
    } else {
        return ns.getHackTime(server.hostname);
    }
}
const weakenTime = (ns: NS, server: Server, player: Player) => 4 * hackTime(ns, server, player);
const growTime = (ns: NS, server: Server, player: Player) => 3.2 * hackTime(ns, server, player);

export const SCORE_1_LABEL = "score_m/st" as const;
export const SCORE_2_LABEL = "score_wm/st" as const;

export function additionalTargetData(ns: NS, server: Server, player?: Player) {
    const player__ = player ?? ns.getPlayer();
    return {
        requiredHackLevel: server.requiredHackingSkill,
        hackChance: hackChance(ns, server, player__),
        hackTime: hackTime(ns, server, player__),
        weakenTime: weakenTime(ns, server, player__),
        "money%": (server.moneyAvailable ?? 0) / (server.moneyMax ?? 1),
        [SCORE_1_LABEL]: calcSimpleScore(ns, server),
        [SCORE_2_LABEL]: calcScoreLevelWeighted(ns, server),
    };
}

export type Override<T, U extends Partial<T>> = Omit<T, keyof U> & U;

export type TargetCandidate = Override<
    Server,
    { purchasedByPlayer: false; hasAdminRights: true; moneyAvailable: number; moneyMax: number }
>;

export function isTargetCandidate(
    server: Pick<
        Server,
        | "moneyAvailable"
        | "moneyMax"
        | "purchasedByPlayer"
        | "requiredHackingSkill"
        | "hasAdminRights"
    >,
    player: { skills: { hacking: Player["skills"]["hacking"] } },
): boolean {
    return (
        server.moneyAvailable !== undefined &&
        server.moneyMax !== undefined &&
        server.moneyMax > 0 &&
        !server.purchasedByPlayer &&
        (server.requiredHackingSkill ?? 0) <= player.skills.hacking &&
        server.hasAdminRights
    );
}

export function calcWeakenCost(ns: NS, s: Server, p: Player): number {
    // TODO
    throw Error("Not implemented");
}

/** @deprecated Use isPrepared(server) instead. */
export function isPrepared(ns: NS, target: string): boolean;
export function isPrepared(server: Server): boolean;
export function isPrepared(nsOrServer: NS | Server, target?: string): boolean {
    if (target !== undefined) {
        return isPreparedLegacy(nsOrServer as NS, target);
    }

    return isPreparedNew(nsOrServer as Server);
}

function isPreparedLegacy(ns: NS, target: string): boolean {
    const hackable =
        ns.hasRootAccess(target) && ns.getServerRequiredHackingLevel(target) < ns.getHackingLevel();
    const server = ns.getServer(target);
    return isMinSec(server) && isMaxGrowth(server) && hackable;
}

function isPreparedNew(
    server: Parameters<typeof isMinSec>[0] & Parameters<typeof isMaxGrowth>[0],
): boolean {
    return isMinSec(server) && isMaxGrowth(server);
}

export function isMaxGrowth(server: Pick<Server, "moneyMax" | "moneyAvailable">): boolean {
    if (server.moneyMax === undefined) {
        throw Error(`'server.moneyMax is undefined`);
    }
    if (server.moneyAvailable === undefined) {
        throw Error(`'server.moneyAvailable is undefined`);
    }
    const mMax = server.moneyMax;
    const mAvailable = server.moneyAvailable;
    return mMax > 10 /* any number */ && mAvailable > mMax * 0.99; /* good enough */
}

export function isMinSec(server: Pick<Server, "minDifficulty" | "hackDifficulty">): boolean {
    if (server.hackDifficulty === undefined) {
        throw Error(`'server.hackDifficulty is undefined`);
    }
    if (server.minDifficulty === undefined) {
        throw Error(`'server.minDifficulty is undefined`);
    }
    const minSec = server.minDifficulty;
    const isSec = server.hackDifficulty;
    return isSec < minSec + 0.05; /* good enough */
}

export function createPreppedMock(server: Server): Server {
    return {
        ...server,
        moneyAvailable: server.moneyMax,
        hackDifficulty: server.minDifficulty,
        backdoorInstalled: true,
        hasAdminRights: true,
    };
}
