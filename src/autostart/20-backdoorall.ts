import { NS, Server } from "@ns";
import { singleInstance } from "/lib/magic";
import { connectTo, scanAll } from "/lib/globalutils";

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    ns.enableLog("singularity.installBackdoor");
    await singleInstance(ns, "force");

    ns.atExit(() => connectTo(ns, "home"));

    while (true) {
        const newBackdoors = await backdoorAll(ns);
        if (newBackdoors) ns.print("New backdoors:", newBackdoors);
        ns.print("Taking a break for seconds=", 10);
        await ns.sleep(10_000);
    }
}

async function backdoorAll(ns: NS) {
    const servers = Array.from(scanAll(ns))
        .map(ns.getServer)
        .filter(needAndCanBackdoor)
        .sort((a, b) => (a.requiredHackingSkill ?? 0) - (b.requiredHackingSkill ?? 0));
    if (servers.length === 0) return false;
    ns.enableLog("singularity.installBackdoor");

    const newBackdoors = [];
    ns.print("INFO Backdoor TODO list: ", servers.map(s => s.hostname));
    for (const { hostname } of servers) {
        const res = connectTo(ns, hostname);
        if (!res) {
            ns.tprint("Failed to connect to ", hostname);
        }

        ns.print("Setup backdoor@", hostname);
        ns.run("scripts/connect.js", 1, "home", 100);
        await ns.singularity.installBackdoor();

        if (ns.getServer(hostname).backdoorInstalled) {
            newBackdoors.push(hostname);
            ns.print("SUCCESS Installed.");
        }
    }

    connectTo(ns, "home");
    return newBackdoors;

    function needAndCanBackdoor(server: Server): boolean {
        if (server.hostname === "home") return false;
        if (server.purchasedByPlayer) return false;
        if (!ns.nuke(server.hostname)) return false;
        if (ns.getServerRequiredHackingLevel(server.hostname) >= ns.getHackingLevel()) return false;
        return server.backdoorInstalled === false;
    }
}
