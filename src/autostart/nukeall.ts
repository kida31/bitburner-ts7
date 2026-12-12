import { NS } from "@ns";
import { nukeAll } from "../lib/globalutils";
import { singleInstance } from "/lib/magic";


export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");

    const results = nukeAll(ns);
    ns.tprint("Changes:\n", results)
}
