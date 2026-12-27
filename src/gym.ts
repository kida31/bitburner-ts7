import { GymLocationName, GymType, NS, Player } from "@ns";
import { singleInstance } from "./lib/magic";

const GYM_LIST: GymLocationName[] = [
    // "Crush Fitness Gym", // Aevum, bad
    // "Iron Gym",  // S13, bad
    "Millenium Fitness Gym", // Volhaven
    "Powerhouse Gym", // S13
    "Snap Fitness Gym", // Aevum
] as const;

const gymTypeToSkill = {
    agi: "agility",
    str: "strength",
    def: "defense",
    dex: "dexterity",
} as const satisfies Record<GymType, keyof Player["skills"]>;

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force", { ignoreArgs: true });
    const levelReq = (ns.args[0] as number) ?? 75;
    
    for (const key in gymTypeToSkill) {
        await trainUntil(key as GymType, levelReq);
    }
    ns.tprint("FINISHED TRAINING");

    async function trainUntil(gType: GymType, levelReq: number) {
        const statType = gymTypeToSkill[gType];
        while (ns.getPlayer().skills[statType] < levelReq) {
            for (const gym of GYM_LIST) {
                if (ns.singularity.gymWorkout(gym, gType, false)) {
                    break;  
                }
            }
            await ns.sleep(10_000);
        }
    }
}
