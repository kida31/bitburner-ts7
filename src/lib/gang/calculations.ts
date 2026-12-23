import { NS, GangGenInfo, GangMemberInfo, GangTaskStats, GangTaskName } from "@ns";

function hasFormulas(ns: NS) {
    return ns.fileExists("Formulas.exe");
}

export function calcGains(
    ns: NS,
    gang: GangGenInfo,
    member: GangMemberInfo,
    task: GangTaskStats,
): {
    money: number;
    respect: number;
    reputation: number;
    wantedLevel: number;
} {
    if (hasFormulas(ns)) {
        return {
            money: ns.formulas.gang.moneyGain(gang, member, task),
            respect: ns.formulas.gang.respectGain(gang, member, task),
            reputation: ns.formulas.gang.reputationGain(gang, member, task, 0, 1),
            wantedLevel: ns.formulas.gang.wantedLevelGain(gang, member, task),
        };
    } else {
        return {
            money: calculateMoneyGain(gang, member, task),
            respect: calculateRespectGain(gang, member, task),
            reputation: task.name === "Terrorism" ? 1 : 0.1,
            wantedLevel: calculateWantedLevelGain(gang, member, task),
        };
    }
}

function calculateWantedPenalty(gang: GangGenInfo): number {
    return gang.respect / (gang.respect + gang.wantedLevel);
}

function calculateRespectGain(
    gang: GangGenInfo,
    member: GangMemberInfo,
    task: GangTaskStats,
): number {
    if (task.baseRespect === 0) return 0;
    let statWeight =
        (task.hackWeight / 100) * member.hack +
        (task.strWeight / 100) * member.str +
        (task.defWeight / 100) * member.def +
        (task.dexWeight / 100) * member.dex +
        (task.agiWeight / 100) * member.agi +
        (task.chaWeight / 100) * member.cha;
    statWeight -= 4 * task.difficulty;
    if (statWeight <= 0) return 0;
    const territoryMult = Math.max(
        0.005,
        Math.pow(gang.territory * 100, task.territory.respect) / 100,
    );
    const territoryPenalty = 0.2 * gang.territory + 0.8; // * currentNodeMults.GangSoftcap;
    if (isNaN(territoryMult) || territoryMult <= 0) return 0;
    const respectMult = calculateWantedPenalty(gang);
    return Math.pow(
        11 * task.baseRespect * statWeight * territoryMult * respectMult,
        territoryPenalty,
    );
}

export function calculateReputationGain(
    respectGain: number,
    favor: number,
    factionRepMult: number,
): number {
    const favorMult = 1 + favor / 100;
    return factionRepMult * respectGain * favorMult; // / GangConstants.GangRespectToReputationRatio;
}

function calculateWantedLevelGain(
    gang: GangGenInfo,
    member: GangMemberInfo,
    task: GangTaskStats,
): number {
    if (task.baseWanted === 0) return 0;
    let statWeight =
        (task.hackWeight / 100) * member.hack +
        (task.strWeight / 100) * member.str +
        (task.defWeight / 100) * member.def +
        (task.dexWeight / 100) * member.dex +
        (task.agiWeight / 100) * member.agi +
        (task.chaWeight / 100) * member.cha;
    statWeight -= 3.5 * task.difficulty;
    if (statWeight <= 0) return 0;
    const territoryMult = Math.max(
        0.005,
        Math.pow(gang.territory * 100, task.territory.wanted) / 100,
    );
    if (isNaN(territoryMult) || territoryMult <= 0) return 0;
    if (task.baseWanted < 0) {
        return 0.4 * task.baseWanted * statWeight * territoryMult;
    }
    const calc = (7 * task.baseWanted) / Math.pow(3 * statWeight * territoryMult, 0.8);

    // Put an arbitrary cap on this to prevent wanted level from rising too fast if the
    // denominator is very small. Might want to rethink formula later
    return Math.min(100, calc);
}

function calculateMoneyGain(
    gang: GangGenInfo,
    member: GangMemberInfo,
    task: GangTaskStats,
): number {
    if (task.baseMoney === 0) return 0;
    let statWeight =
        (task.hackWeight / 100) * member.hack +
        (task.strWeight / 100) * member.str +
        (task.defWeight / 100) * member.def +
        (task.dexWeight / 100) * member.dex +
        (task.agiWeight / 100) * member.agi +
        (task.chaWeight / 100) * member.cha;

    statWeight -= 3.2 * task.difficulty;
    if (statWeight <= 0) return 0;
    const territoryMult = Math.max(
        0.005,
        Math.pow(gang.territory * 100, task.territory.money) / 100,
    );
    if (isNaN(territoryMult) || territoryMult <= 0) return 0;
    const respectMult = calculateWantedPenalty(gang);
    const territoryPenalty = 0.2 * gang.territory + 0.8; // * currentNodeMults.GangSoftcap;
    return Math.pow(
        5 * task.baseMoney * statWeight * territoryMult * respectMult,
        territoryPenalty,
    );
}
export function getBestTaskFor(ns: NS, gain: Goal): GangTaskName {
    if (gain === "train") {
        return "Train Combat";
    }

    if (gain === "wantedLevel") {
        return "Vigilante Justice";
    }

    const members = ns.gang.getMemberNames().map((m) => ns.gang.getMemberInformation(m));
    const gang = ns.gang.getGangInformation();
    const tasks = ns.gang.getTaskNames().map((t) => ns.gang.getTaskStats(t));

    const data = tasks.map((t) => ({
        name: t.name as GangTaskName,
        ...calcGains(ns, gang, members[0], t),
    }));
    return data.sort((a, b) => b[gain] - a[gain])[0].name;
}

export type Goal = keyof ReturnType<typeof calcGains> | "train";
export const TASK_GOALS: Goal[] = ["money", "reputation", "respect", "train"] as const;


