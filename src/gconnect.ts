import { NS } from "@ns";
import { connectTo } from "./lib/globalutils/connections";
import { findPathTo } from "./lib/globalutils/connections";


export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    ns.tprint(`Connecting to ${target}`);

    const path = findPathTo(ns, ns.getHostname(), target);

    if (!path) {
        ns.tprint("No route found!");
        return;
    }

    ns.tprint(`Route: ${path.join(" -> ")}`);

    const success = connectTo(ns, target);
    ns.tprint(success ? "Connection successful!" : "Connection failed!");
}