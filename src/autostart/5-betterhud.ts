import { NS } from "@ns";
import { OverviewExtra, updateOverviewHud } from "/lib/terminal/overview-ext";
import { singleInstance } from "/lib/magic";

export async function main(ns: NS) {
    await singleInstance(ns, "force")
    ns.tprint("INFO Started Overview HUD extension.")
    const keys = Object.keys(OverviewExtra.all(ns));
    for(const k of keys) {
        OverviewExtra.remove(ns, k);
    }
    
    while (true) {
        updateOverviewHud(ns);
        await ns.sleep(100);
    }
}
