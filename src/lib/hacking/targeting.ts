import { NS, Player, Server } from "@ns";

// Money per security * time
export function calcSimpleScore(ns: NS, hostname: string): number {
    const server = ns.getServer(hostname);
    const player = ns.getPlayer();

    if (server.moneyMax === undefined || server.minDifficulty === undefined) return 0;

    const maxMoney = server.moneyMax;
    const minSecurity = server.minDifficulty;
    const hackTimeMs = hackTime(ns, server, player);

    return maxMoney / (minSecurity * hackTimeMs);
}

export function calcScoreLevelWeighted(ns: NS, hostname: string): number {
    const server = ns.getServer(hostname);
    const player = ns.getPlayer();

    if (server.requiredHackingSkill === undefined) return 0;

    const rLvl = server.requiredHackingSkill * 2;
    const pLvl = player.skills.hacking;

    const weight = clamp(remap(pLvl, rLvl, rLvl * 2, 0.5, 1.0), 0, 1);
    return calcSimpleScore(ns, hostname) * weight;
}

function hackPercent(ns: NS, server: Server, player: Player) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.hackPercent(server, player);
    }
    return ns.hackAnalyze(server.hostname);
}

export function calcScoreWIP(ns: NS, s: number, hostname: string, cores: number = 1) {
    const server = ns.getServer(hostname);
    const player = ns.getPlayer();
    /*
    H = round(s/hackPercent)
    G = ceil(1.01·growThreads(k, M, M(1−s), M))
    W1 = ceil(1.02·0.002·H/weakenEffect)
    W2 = ceil(1.02·0.004·G/weakenEffect)
    Income E = c·s·M;
    RAM-seconds R = t_h·(1.7H + 1.75·3.2·G + 1.75·4·W). 
    */

    const p = hackPercent(ns, server, player);
    const maxMoney = server.moneyMax as number;
    const c = hackChance(ns, server, player);
    const t_h = hackTime(ns, server, player);

    const H = Math.round(s / p);
    const G = Math.ceil(1.01 * growThreads(ns, server, player, maxMoney));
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

function growThreads(ns: NS, server: Server, player: Player, targetMoney: number) {
    if (isFormulasUnlocked(ns)) {
        return ns.formulas.hacking.growThreads(server, player, targetMoney);
    } else {
        const multi = targetMoney / server.moneyAvailable!;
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

export function additionalTargetData(ns: NS, hostname: string) {
    const server = ns.getServer(hostname);
    const player = ns.getPlayer();
    return {
        requiredHackLevel: server.requiredHackingSkill,
        hackChance: hackChance(ns, server, player),
        hackTime: hackTime(ns, server, player),
        weakenTime: weakenTime(ns, server, player),
        "money%": (server.moneyAvailable ?? 0) / (server.moneyMax ?? 1),
        [SCORE_1_LABEL]: calcSimpleScore(ns, hostname),
        [SCORE_2_LABEL]: calcScoreLevelWeighted(ns, hostname),
    };
}
