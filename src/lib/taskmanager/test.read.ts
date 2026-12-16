import { NS } from "@ns";
import { NSDatabase } from "../db";

export async function main(ns: NS) {
    const db = new NSDatabase(ns);
    while (true) {
        await db.load();
        const nums = db.get<number[]>("test");
        ns.tprint(nums);
        
        await ns.sleep(1000);
    }
}