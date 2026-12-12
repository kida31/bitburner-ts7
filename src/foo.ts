import { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const target = "joesguns";
      const flatHackAmount = 0.2 * ns.getServerMaxMoney(target);
    const tHack = ns.hackAnalyzeThreads(target, flatHackAmount);

    ns.tprint("thack=", tHack);
}
