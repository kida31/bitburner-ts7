import { NS } from "@ns";
import { updateOverviewHud } from "/lib/terminal/overview-ext";
import { singleInstance } from "/lib/magic";

export async function main(ns: NS) {
    await singleInstance(ns, "force")
    ns.tprint("INFO Started Overview HUD extension.")
    while (true) {
        updateOverviewHud(ns);
        await ns.sleep(100);
    }
}
