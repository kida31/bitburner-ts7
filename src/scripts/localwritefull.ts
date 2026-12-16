import { NS } from "@ns";
import { setPidPort } from "../lib/communication/ports";
import { setStorageLocal } from "../lib/storage";

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit();
    }

    const [dbString, ..._] = ns.args;

    if (typeof dbString !== "string") {
        ns.tprint("ERROR serialized db must be a string");
        ns.exit();
    }

    const db = JSON.parse(dbString);

    setStorageLocal(ns, db);
    setPidPort<boolean>(ns, true);
}
