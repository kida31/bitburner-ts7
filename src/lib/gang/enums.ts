import { GangMemberUpgradeNameEnumType, GangMemberUpgradeName } from "@ns";

export type GangUpgrade = GangMemberUpgradeName & (typeof GANG_UPGRADE)[keyof typeof GANG_UPGRADE];
export type GangAugmentation = GangMemberUpgradeName &
    (typeof GANG_AUGMENTATION)[keyof typeof GANG_AUGMENTATION];

export const GANG_UPGRADE = {
    Bat: "Baseball Bat",
    Katana: "Katana",
    Malorian: "Malorian-3516",
    Hansen: "Hansen-HA7",
    Arasaka: "Arasaka-HJSH18",
    Militech: "Militech-M251s",
    Nokota: "Nokota-D5",
    Techtronika: "Techtronika-SPT32",

    Vest: "Bulletproof Vest",
    FullArmor: "Full Body Armor",
    LiquidArmor: "Liquid Body Armor",
    GrapheneArmor: "Graphene Plating Armor",

    Herrera: "Herrera Outlaw GTS",
    Yaiba: "Yaiba ASM-R250 Muramasa",
    Rayfield: "Rayfield Caliburn",
    Quadra: "Quadra Sport R-7",

    NukeRootkit: "NUKE Rootkit",
    SoulstealerRootkit: "Soulstealer Rootkit",
    DemonRootkit: "Demon Rootkit",
    HmapNode: "Hmap Node",
    JackRipper: "Jack the Ripper",
} as const satisfies Partial<GangMemberUpgradeNameEnumType>;

export const GANG_AUGMENTATION = {
    BionicArms: "Bionic Arms",
    BionicLegs: "Bionic Legs",
    BionicSpine: "Bionic Spine",
    BrachiBlades: "BrachiBlades",
    Nanofiber: "Nanofiber Weave",
    SyntheticHeart: "Synthetic Heart",
    SynfibrilMuscle: "Synfibril Muscle",
    BitWire: "BitWire",
    Neuralstimulator: "Neuralstimulator",
    DataJack: "DataJack",
    GrapheneBoneLacings: "Graphene Bone Lacings",
} as const satisfies Partial<GangMemberUpgradeNameEnumType>;
