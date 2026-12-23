import { NS } from "@ns";
import { loadNamespace } from "../portstorage";

const BASE_MEMBER_NAME = "member";
const MEMBER_NAMES = [
    "Smurfette",
    "Papa",
    "Brainy",
    "Clumsy",
    "Hefty",
    "Grouchy",
    "Handy",
    "Jokey",
    "Greedy",
    "Chef",
    "Vanity",
    "Lazy",
] as const;

function createNameVariant(ns: NS, baseName: string): string {
    const usedNames = new Set(ns.gang.getMemberNames());
    let i: number = 0;
    for (; i < 100; i++) {
        const candidate = `${baseName}${i}`;
        if (!usedNames.has(candidate)) return candidate;
    }
    throw new Error("wtf? why is everything already taken");
}

export const GangNS = loadNamespace("gang");
const DATA_KEY = "data";

export function setPollData(ns: NS, data: unknown[]) {
    GangNS.set(ns, DATA_KEY, data);
}

export function getPollData(ns: NS) {
    return GangNS.get(ns, DATA_KEY);
}

export function recruitAll(ns: NS) {
    while (true) {
        const mName = pickMemberName(ns, ns.gang.getMemberNames().length);
        if (ns.gang.recruitMember(mName)) {
            ns.print("Recruited '", mName, "'");
            ns.gang.setMemberTask(mName, "Train Combat");
        } else {
            ns.print("Cannot recruit any more. (current=", ns.gang.getMemberNames().length, ")");
            break;
        }
    }
}

export function pickMemberName(ns: NS, idx: number) {
    if (idx < MEMBER_NAMES.length) {
        return MEMBER_NAMES[idx] + "-" + (idx + 1);
    } else {
        return createNameVariant(ns, BASE_MEMBER_NAME);
    }
}

export function renameAll(ns: NS) {
    const gibberish = "galjksgse98492";
    ns.enableLog("gang.renameMember");
    if (
        !ns.gang
            .getMemberNames()
            .map((n) => ns.gang.renameMember(n, createNameVariant(ns, gibberish)))
            .every((b) => b)
    ) {
        ns.tprint("Failed to rename members to gibberish names");
        return;
    }
    if (
        !ns.gang
            .getMemberNames()
            .map((n, idx) => ns.gang.renameMember(n, pickMemberName(ns, idx)))
            .every((b) => b)
    ) {
        ns.tprint("Failed to rename members to real names");
    }
    ns.tprint("Renamed");
}
