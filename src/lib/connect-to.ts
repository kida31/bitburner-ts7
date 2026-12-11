import { NS } from "@ns";
import { FindPathTo } from "./find-paths";


export function connectTo(ns: NS, hostname: string): boolean {
    const path = FindPathTo(ns, ns.getHostname(), hostname);
    if (!path) return false;

    return path.slice(1).every(server => ns.singularity.connect(server));
}

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;

    ns.tprint(`Connecting to ${target}`);

    const path = FindPathTo(ns, ns.getHostname(), target);

    if (!path) {
        ns.tprint("No route found!");
        return;
    }

    ns.tprint(`Route: ${path.join(" -> ")}`);

    const success = connectTo(ns, target);
    ns.tprint(success ? "Connection successful!" : "Connection failed!");
}