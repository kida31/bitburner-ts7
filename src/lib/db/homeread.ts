import { NS } from "@ns";
import { loadDb } from "./operations";
import { setPidPort } from "../communication/ports";

export const SCRIPT_NAME = "homeread.js"

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit()
    }
    const db = loadDb(ns);
    setPidPort(ns, db);
}