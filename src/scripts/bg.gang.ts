import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import { GangNS } from "/lib/gang/general";

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force", { ignoreArgs: true });
    const updateIntervalMs = (ns.args[0] as number) ?? 250;

    const tasks = ns.gang.getTaskNames().map((gt) => ns.gang.getTaskStats(gt));
    const gang = ns.gang.getGangInformation();

    while (true) {
        const members = ns.gang
            .getMemberNames()
            .map((memberName) => ns.gang.getMemberInformation(memberName));

        GangNS.set(ns, "gang", gang);
        GangNS.set(ns, "tasks", tasks);
        GangNS.set(ns, "members", members);

        await ns.sleep(updateIntervalMs);
    }
}
