import { NS } from "@ns";
import { nukeAll } from "../lib/globalutils";
import { singleInstance } from "/lib/magic";


export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");

    while (true) {
        const results = nukeAll(ns);
        ns.tprint("INFO NUKE-ALL Changes:\n", results)
        await ns.sleep(10 * 60 * 1000);
    }
}
