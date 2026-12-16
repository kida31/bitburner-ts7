import { NS } from "@ns";
import { setPidPort } from "../lib/communication/ports";
import { setValueLocal } from "../lib/storage/storage";

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Can only run this from home");
        ns.exit();
    }

    if (ns.args.length < 2) {
        ns.tprint("ERROR Require key and value.");
        ns.exit();
    }

    const [key, valueString, ..._] = ns.args;

    if (typeof key !== "string") {
        ns.tprint("ERROR Key must be a string");
        ns.exit();
    }

    if (typeof valueString !== "string") {
        ns.tprint("ERROR value must be a string");
        ns.exit();
    }

    const value = JSON.parse(valueString as string);

    setPidPort<boolean>(ns, homeWrite(ns, key, value));
}

export function homeWrite(ns: NS, key: string, value: any): boolean {
    setValueLocal(ns, key, value);
    return true;
}
