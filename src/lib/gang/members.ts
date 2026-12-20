import { GangMemberInfo, GangTaskName, NS } from "@ns";
import { recruitAll } from "./general";
import { buyStuffForGang } from "./combat";

export function isAscensionCandidate(ns: NS, memberName: string, index: number) {
    const multiTreshhold = 1.0 + 0.05 * (12 - index);
    const res = ns.gang.getAscensionResult(memberName);
    return [res?.str, res?.def, res?.dex, res?.agi]
        .map((v) => v ?? 1.0)
        .some((v) => v >= multiTreshhold);
}

const MEMBER_LIFE_CYCLE = ["train", "respect", "working"] as const satisfies Assignment[];
type Assignment = "train" | "respect" | "working";

const MAX_TRAINING_MEMBERS = 0.2;
const RESPECT_MIN_FOR_TERRITORY = 1_000_000;

function pickTask(ns: NS, state: Assignment): GangTaskName {
    switch (state) {
        case "train":
            return "Train Combat";
        case "respect":
            return "Terrorism";
        case "working":
            return demandedTask();
        default:
            return "Train Combat";
    }

    function demandedTask(): GangTaskName {
        const gang = ns.gang.getGangInformation();
        if (gang.wantedPenalty < 0.95) {
            return "Vigilante Justice";
        }
        if (gang.respect > RESPECT_MIN_FOR_TERRITORY) {
            if (gang.power < 500) {
                return "Territory Warfare";
            }
        }
        return "Traffick Illegal Arms";
    }
}

const memberState = new Map<string, Assignment>();

async function manageMembers(ns: NS) {
    // per cycle calc
    const members = ns.gang.getMemberNames().map((m) => ns.gang.getMemberInformation(m));
    const gang = ns.gang.getGangInformation();

    recruitAll(ns);
    updateAssignments(ns, members);
    buyStuffForGang(ns);
}

function updateAssignments(ns: NS, members: GangMemberInfo[]) {
    // init
    members.forEach((m) => {
        if (!memberState.has(m.name)) memberState.set(m.name, "train");
    });

    // Respect -> Working

    // Train -> Respect

    // Train
    const trainLimit = Math.floor(members.length * MAX_TRAINING_MEMBERS);
    const currentTrain = members.filter((m) => memberState.get(m.name) === "train").length;
    if (currentTrain < trainLimit) {
        for (const [i, m] of members.entries()) {
            if (isAscensionCandidate(ns, m.name, i) && ns.gang.ascendMember(m.name)) {
                const res = ns.gang.getAscensionResult(m.name);
                ns.print(`Ascended member #${i} '${m.name}'. ${JSON.stringify(res, undefined, 2)}`);
                break;
            }
        }
    }
}
