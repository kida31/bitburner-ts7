// TODO: scrap #scrap
import { NS } from "@ns";
import { prepareGrowth, prepareSecurity } from "/lib/hacking/preparation";

export async function main(ns: NS): Promise<void> {
    const msSinceAug = Date.now() - ns.getResetInfo().lastAugReset;
    if (msSinceAug > 10 * 60 * 1000) {
        ns.tprint(`autoprogess disabled. ${ns.format.time(msSinceAug)} passed.`);
        return;
    }
    ns.ui.openTail();
    await noodsAndJoes(ns);

    while (ns.singularity.getFactionRep("Daedalus") < 1000) {
        joinEverything(ns);
        await ns.sleep(1000);
    }

    ns.ui.closeTail();
}

async function noodsAndJoes(ns: NS) {
    ns.singularity.universityCourse("Rothman University", "Data Structures", false);
    while (ns.getHackingLevel() < 10) {
        await ns.sleep(10_000)
    }

    async function prepareAndLoop(target: string, preRun?: () => void) {
        while (2 * ns.getServerRequiredHackingLevel(target) > ns.getHackingLevel()) {
            await ns.sleep(1000);
        }
        await prepareSecurity(ns, target);
        await prepareGrowth(ns, target);
        preRun?.();
        return ns.run("loopbatch.js", 1, target);
    }

    let pid = await prepareAndLoop("n00dles");
    pid = await prepareAndLoop("joesguns", () => ns.kill(pid));

    while (!ns.singularity.purchaseTor()) {
        await ns.sleep(1_000);
    }
    ns.singularity.getDarkwebPrograms().forEach(ns.singularity.purchaseProgram);

    pid = await prepareAndLoop("phantasy", () => ns.kill(pid));

    while (
        !ns.singularity
            .getDarkwebPrograms()
            .map(ns.singularity.purchaseProgram)
            .every((b) => b)
    ) {
        await ns.sleep(1_000);
    }

    pid = await prepareAndLoop("the-hub", () => ns.kill(pid));
}

function joinEverything(ns: NS) {
    for (const f of ns.singularity.checkFactionInvitations()) {
        ns.singularity.joinFaction(f);
    }
}
