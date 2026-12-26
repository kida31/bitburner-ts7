import { NS } from "@ns";
import { psAll, scanAll } from "./lib/globalutils";
import { isPrepared } from "./lib/hacking/targeting";
import { LOOPBATCH_SCRIPT } from "./lib/script-paths";

// test file for misc function calls
export async function main(ns: NS): Promise<void> {
    const ps = psAll(ns).filter((p) => p.filename === LOOPBATCH_SCRIPT);
    const targetList = Array.from(scanAll(ns))
        .map((s) => ns.getServer(s))
        .filter((s) => s.hostname !== "home" && !s.purchasedByPlayer)
        .filter((s) => !ps.some((p) => p.args[0] === s.hostname))
        .filter((s) => isPrepared(ns, s.hostname));

    targetList.forEach((s) => {
        ns.tprint("Running against ", s.hostname);
        ns.run(LOOPBATCH_SCRIPT, 1, s.hostname);
    });
}
