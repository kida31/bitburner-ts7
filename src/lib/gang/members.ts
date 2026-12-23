import { GangMemberInfo, GangTaskName, NS } from "@ns";
import { GangNS, recruitAll } from "./general";
import { buyStuffForGang } from "./combat";
import { assertTrue } from "../assertions";
import { getBestTaskFor, Goal } from "./calculations";

export function isAscensionCandidate(ns: NS, memberName: string, index: number) {
    const multiTreshhold = Math.min(
        1.0 + 0.05 * (12 - index),
        calculateAscendTreshold(ns, memberName),
    );
    const res = ns.gang.getAscensionResult(memberName);
    return (
        Math.min(...[res?.str, res?.def, res?.dex, res?.agi].map((v) => v ?? 1.0)) >= multiTreshhold
    );
}

function calculateAscendTreshold(ns: NS, memberName: string) {
    // Credit: Mysteyes. https://discord.com/channels/415207508303544321/415207923506216971/940379724214075442
    const isHacking = ns.gang.getGangInformation().isHacking;
    let metric: keyof GangMemberInfo = isHacking ? "hack_asc_mult" : "str_asc_mult";
    let mult = ns.gang.getMemberInformation(memberName)[metric];
    if (mult < 1.632) return 1.6326;
    if (mult < 2.336) return 1.4315;
    if (mult < 2.999) return 1.284;
    if (mult < 3.363) return 1.2125;
    if (mult < 4.253) return 1.1698;
    if (mult < 4.86) return 1.1428;
    if (mult < 5.455) return 1.1225;
    if (mult < 5.977) return 1.0957;
    if (mult < 6.496) return 1.0869;
    if (mult < 7.008) return 1.0789;
    if (mult < 7.519) return 1.073;
    if (mult < 8.025) return 1.0673;
    if (mult < 8.513) return 1.0631;
    return 1.0591;
}

/**
 * Member cycle
 * Training (exclusive training)
 * - new recruits
 * - "Train Combat" until growth slows down
 * - at most X members, unless fresh recruits,
 * Rebuild Respect
 * - After Training
 * - no limit
 * - Build respect until it slows down
 * Active Work
 * - Assigned to required work depending on need
 * - Needs: Reach Territory minimum, Reach Wanted minimum OR target penalty, money, respect
 * - TODO better task assignments
 * (Ascension)
 * - Any member that fits ascension threshold can be considered.
 * - Only ascend when current "in training" people does not exceed limit
 */
enum MemberCycle {
    TRAIN = "train",
    RESPECT = "respect",
    ACTIVE_WORK = "work",
}
type MemberAssignments = Record<string, MemberCycle>;

function maxTrainCount(ns: NS): number {
    return 3;
}

function perCycleGainExp(totalMulti: number, timeSec: number): number {
    return totalMulti ** (1 / (timeSec * 5)) - 1;
}

function perCycleGainLinear(totalMulti: number, timeSec: number): number {
    // (x) * 5 * sec = multi
    return totalMulti / (5 * timeSec);
}

export async function manageMembersMain(ns: NS) {
    // per cycle calc
    ns.print("INFO Recruiting members...");
    recruitAll(ns);
    ns.print("INFO Purchasing items...");
    buyStuffForGang(ns);
    ns.print("INFO Update member assignments...");
    const newAssignments = updateMembers(
        ns,
        GangNS.get<MemberAssignments>(ns, "assignments") ?? {},
    );

    ns.print("Persist new gang assignments");
    GangNS.set<MemberAssignments>(ns, "assignments", newAssignments);
    return newAssignments;
}

function updateMembers(ns: NS, assignments: Record<string, MemberCycle>) {
    const uTask: GangTaskName = "Unassigned";
    const members = ns.gang.getMemberNames().map(ns.gang.getMemberInformation);
    members
        .filter((m) => assignments[m.name] === undefined || m.task === uTask)
        .forEach((m) => (assignments[m.name] = MemberCycle.TRAIN)); // Default to train

    for (const m of members.filter((m) => assignments[m.name] === MemberCycle.TRAIN)) {
        const newState = handleTrainingMember(ns, m);
        assignments[m.name] = newState;
    }

    for (const m of members.filter((m) => assignments[m.name] === MemberCycle.RESPECT)) {
        const newState = handleRespectBuildingMember(ns, m);
        assignments[m.name] = newState;
    }

    for (const m of members.filter((m) => assignments[m.name] === MemberCycle.ACTIVE_WORK)) {
        handleWorkingMember(ns, m);
    }

    const msSinceAug = Date.now() - ns.getResetInfo().lastAugReset;
    if (msSinceAug > 30 * 60 * 1000) {
        // Only consider training if stable in new augment
        for (const m of members) {
            const currentTrainCount = members.filter(
                (m) => assignments[m.name] === MemberCycle.TRAIN,
            ).length;
            const isCurrentlyTrain = assignments[m.name] === MemberCycle.TRAIN;
            if (isCurrentlyTrain || currentTrainCount < maxTrainCount(ns)) {
                const ascended = tryAscension(ns, m);
                if (ascended) {
                    assignments[m.name] = MemberCycle.TRAIN;
                }
            }
        }
    }
    return assignments;
}

function handleTrainingMember(ns: NS, member: GangMemberInfo) {
    const task = getBestTaskFor(ns, "train");
    if (member.task !== task) {
        assertTrue(
            ns.gang.setMemberTask(member.name, task),
            "Failed to assign member to training.",
        );
        ns.print(`Assign '${member.name}' to ${task}`);
        return MemberCycle.TRAIN;
    }

    const gainThreshold = perCycleGainLinear(2, 15 * 60); // double in 15 minutes

    const relativeGain = Math.min(
        (member.expGain?.str_exp ?? 0) / member.str_exp,
        (member.expGain?.def_exp ?? 0) / member.def_exp,
        (member.expGain?.dex_exp ?? 0) / member.dex_exp,
        (member.expGain?.agi_exp ?? 0) / member.agi_exp,
    );
    const growingWell = relativeGain > gainThreshold;

    if (growingWell) {
        ns.print(
            `[Training] '${member.name}' +${ns.format.percent(relativeGain * 5)}/s (>=? ${ns.format.percent(gainThreshold)})`,
        );
        // keep in training
        return MemberCycle.TRAIN;
    } else {
        ns.print(`'${member.name}': Training slowed down. Switching to next. RESPECT`);
        return MemberCycle.RESPECT;
    }
}

function handleRespectBuildingMember(ns: NS, member: GangMemberInfo) {
    const task = getBestTaskFor(ns, "respect");
    if (member.task !== task) {
        assertTrue(
            ns.gang.setMemberTask(member.name, task),
            `Failed to assign member to '${task}'.`,
        );
        ns.print(`Assign '${member.name}' to ${task}`);
        return MemberCycle.RESPECT;
    }

    const gain = perCycleGainLinear(2, 20 * 60); // double per in twenty minutes
    const relativeGain = member.respectGain / member.earnedRespect;
    const growingWell = relativeGain > gain;

    if (!growingWell) {
        ns.print(`'${member.name}': Respect growth slowed down. Switching to next WORK`);
        return MemberCycle.ACTIVE_WORK;
    } else {
        ns.print(
            `[Respect]  '${member.name}' +${ns.format.percent(relativeGain * 5)}/s (>=? ${ns.format.percent(gain)})`,
        );
        return MemberCycle.RESPECT;
    }
}

function handleWorkingMember(ns: NS, member: GangMemberInfo): void {
    const goal = determineGoal(ns);
    const task = goal ? getBestTaskFor(ns, goal) : undefined;
    if (!task) {
        return;
    }
    if (member.task != task) {
        assertTrue(ns.gang.setMemberTask(member.name, task), `Failed to assign member to ${task}.`);
        return;
    }
}

function tryAscension(ns: NS, member: GangMemberInfo): boolean {
    const allMembers = ns.gang.getMemberNames();
    const idx = allMembers.findIndex((m) => m === member.name);
    assertTrue(idx >= 0, "Expected member in list. Got index=-1");

    if (isAscensionCandidate(ns, member.name, idx)) {
        const res = ns.gang.ascendMember(member.name);
        if (res) {
            ns.print(`Ascended '${member.name}'`);
            return true;
        } else {
            ns.print("ERROR Failed to ascend: ", member.name);
            return false;
        }
    }
    return false;
}

function determineGoal(ns: NS): Goal | undefined {
    const gang = ns.gang.getGangInformation();

    
    // Missing: reputation, cannot access. Placeholder: first minutes
    const msSinceAug = Date.now() - ns.getResetInfo().lastAugReset;
    if (msSinceAug < 60 * 1000) {
        return "reputation";
    }

    if (gang.respect < 3_000_000) {
        return "respect"; 
    }

    if (gang.wantedPenalty < 0.95 && gang.wantedLevel > 2.0) {
        return "wantedLevel";
    }

    if (ns.getPlayer().money < 10e9) {
        return "money";
    }
    return undefined;
}
