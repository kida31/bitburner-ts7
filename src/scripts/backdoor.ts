import { NS } from "@ns";
import { setPidPortValue } from "/lib/communication/ports";

export type BackdoorResponse = {
    message: string;
};

export async function main(ns: NS): Promise<void> {
    await ns.singularity.installBackdoor();
    setPidPortValue<BackdoorResponse>(ns, { message: "ok" });
}
