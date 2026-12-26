import { NS } from "@ns";
import { psAll } from "/lib/globalutils";
import { HACK_SCRIPT } from "/lib/script-paths";

const sessionTimeMs = performance.now();

export async function main(ns: NS): Promise<void> {
    ns.tprint("time since start:", ns.format.time(sessionTimeMs));

    const pList = psAll(ns);

    for (const hProcess of pList.filter((p) => p.filename === HACK_SCRIPT)) {
        ns.kill(hProcess.pid);
    }
}
