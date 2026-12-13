import { NS } from "@ns";
import { nukeAll } from "../lib/globalutils";
import { singleInstance } from "/lib/magic";


export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");

    while (true) {
        const results = nukeAll(ns);
        if (results.nuke > 0) {
            ns.tprint("INFO new targets rooted:\n", results)
        } else {
            ns.print("INFO ", results)
        }
        await ns.sleep(1 * 60 * 1000);
    }
}
