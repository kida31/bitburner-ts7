import { NS } from "@ns";
import { setPidPort } from "../lib/communication/ports";
import { getStorageLocal } from "../lib/storage";

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit();
    }

    const db = getStorageLocal(ns)
    setPidPort(ns, db);
}
