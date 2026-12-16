import { NS } from "@ns";
import { NSDatabase } from "../db";

export async function main(ns: NS) {
    const db = new NSDatabase(ns);
    const runningNums = [];
    while (true) {
        await db.load();

        const t = Math.floor(Date.now());
        runningNums.push(t);
        while (runningNums.length > 10) {
            runningNums.shift();
        }

        await db.set("test", runningNums);
        await ns.sleep(1000);
    }
}