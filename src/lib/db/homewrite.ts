import { NS } from "@ns";
import { writeDbValue } from "./operations";
import { setPidPort } from "../communication/ports";

export const SCRIPT_NAME = "homewrite.js"

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit();
    }

    if (ns.args.length < 2) {
        ns.tprint("ERROR Require key and value.");
        ns.exit();
    }

    const [key, value, ..._] = ns.args;

    if (typeof key !== "string") {
        ns.tprint("ERROR Key must be a string");
        ns.exit();
    }

    setPidPort<boolean>(ns, homeWrite(ns, key, value));
}

export function homeWrite(ns: NS, key: string, value: any): boolean {
    writeDbValue(ns, key, value);
    return true;
}