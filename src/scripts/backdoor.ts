import { NS } from "@ns";
import { setPidPortValue } from "/lib/communication/ports";

export type BackdoorResponse = {
    message: string;
};

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    ns.tprint("Attempting BD:", target);
    ns.run("scripts/connect.js", 1, target)
    ns.run("scripts/connect.js", 1, "home", 10);
    ns.tprint(ns.singularity.getCurrentServer());
    await ns.singularity.installBackdoor();
    setPidPortValue<BackdoorResponse>(ns, { message: "ok" });
}
