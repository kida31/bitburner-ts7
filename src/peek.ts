import { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
    const portId = ns.args[0] as number;
    const port = ns.port.getHandle(portId);
    ns.tprint(port.peek());
}
