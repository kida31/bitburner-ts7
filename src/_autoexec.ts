import { NS } from "@ns";
import { AUTOSTART_SCRIPTS } from "./lib/script-paths";

export async function main(ns: NS): Promise<void> {
    AUTOSTART_SCRIPTS.map((s) => s).forEach((s) => ns.run(s));
}
