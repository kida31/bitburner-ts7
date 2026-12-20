import { NS, GangTaskName } from "@ns";
import { GangAugmentation, GangUpgrade } from "./enums";
import { isAscensionCandidate } from "./members";

const COMBAT_UPGRADES: GangUpgrade[] = [
    "Baseball Bat",
    "Katana",
    "Malorian-3516",
    "Hansen-HA7",
    "Arasaka-HJSH18",
    "Militech-M251s",
    "Nokota-D5",
    "Techtronika-SPT32",

    "Bulletproof Vest",
    "Full Body Armor",
    "Liquid Body Armor",
    "Graphene Plating Armor",

    "Herrera Outlaw GTS",
    "Yaiba ASM-R250 Muramasa",
    "Rayfield Caliburn",
    "Quadra Sport R-7",

    //  "NUKE Rootkit",
    //  "Soulstealer Rootkit",
    //  "Demon Rootkit",
    //  "Hmap Node",
    //  "Jack the Ripper",
] as const;

const COMBAT_AUGMENTATIONS: GangAugmentation[] = [
    "Bionic Arms",
    "Bionic Legs",
    "Bionic Spine",
    "BrachiBlades",
    "Nanofiber Weave",
    "Synthetic Heart",
    "Synfibril Muscle",
    //  "BitWire",
    //  "Neuralstimulator",
    //  "DataJack",
    "Graphene Bone Lacings",
] as const;

export function buyStuffForGang(ns: NS) {
    const members = ns.gang.getMemberNames().map((m) => ns.gang.getMemberInformation(m));

    const { upgrades, augmentations } = getAffordablePurchases(ns);
    let count = 0;
    for (const m of members) {
        for (const eName of upgrades) {
            if (ns.gang.purchaseEquipment(m.name, eName)) {
                ns.print(`Purchased '${eName}' for '${m.name}`);
                count++;
            }
        }
        for (const aName of augmentations) {
            if (ns.gang.purchaseEquipment(m.name, aName)) {
                ns.print(`Purchased '${aName}' for '${m.name}`);
                count++;
            }
        }
    }

    ns.print("Purchased ", count, " items.");
}

export async function testAscension(ns: NS) {
    for (const [idx, memberName] of ns.gang.getMemberNames().entries()) {
        const isWorthAsc = isAscensionCandidate(ns, memberName, idx);

        if (isWorthAsc) {
            const b: boolean = (await ns.prompt(
                `${JSON.stringify(ns.gang.getAscensionResult(memberName), undefined, 2)}\nAscend '${memberName}'?`,
            )) as boolean;
            if (b && ns.gang.ascendMember(memberName)) {
                ns.print("Ascended ", memberName);
            }
        }
    }
}

export function assignTaskAll(ns: NS, task: GangTaskName) {
    for (const member of ns.gang.getMemberNames()) {
        ns.gang.setMemberTask(member, task);
        ns.print(`Set '${member}' task to '${task}'`);
    }
}

function getAffordablePurchases(ns: NS) {
    const members = ns.gang.getMemberNames();

    const budget = ns.getServerMoneyAvailable("home");
    const upgCostTh = 0.5 / members.length;
    const augCostTh = 0.5 / members.length;

    const maxUpgradeCost = budget * upgCostTh;
    const maxAugCost = budget * augCostTh;

    // Realistically, if you can afford augmentations, you can afford all weapons.
    // if you can barely afford weapons, you cannot afford any augmentations. So they can be the same number

    return {
        upgrades: COMBAT_UPGRADES.filter((upg) => ns.gang.getEquipmentCost(upg) <= maxUpgradeCost),
        augmentations: COMBAT_AUGMENTATIONS.filter(
            (aug) => ns.gang.getEquipmentCost(aug) <= maxAugCost,
        ),
    };
}
