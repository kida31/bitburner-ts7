import { NS } from "@ns";
import { connectTo } from "/lib/globalutils";

export async function main(ns: NS): Promise<void> {
    const target = ns.args[0] as string;
    const delay = (ns.args[1] as number | undefined) ?? 0;
    await ns.sleep(delay);
    connectTo(ns, target);
}
