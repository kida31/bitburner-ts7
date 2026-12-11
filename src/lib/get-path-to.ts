import { NS } from "@ns";
import { FindPathTo } from "./find-paths";

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    ns.tprint(`Connecting to ${target}`);

    const path = FindPathTo(ns, target, ns.getHostname());

    if (!path) {
        ns.tprint("No route found!");
        return;
    }

    ns.tprint(`Route: ${path.join("\n -> ")}`);
}