import { NS } from "@ns";
import { loadDb } from "../lib/db/operations";
import { setPidPort } from "../lib/communication/ports";

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit();
    }
    const db = loadDb(ns);
    setPidPort(ns, db);
}
