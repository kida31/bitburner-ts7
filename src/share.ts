import { NS } from "@ns";
import { getValue } from "./lib/communication/ports";

const GB_RESERVED = 1024 * 1024;
const SHARE_SCRIPT = "scripts/share.js";
const KEY = "share.js"

export async function main(ns: NS): Promise<void> {
  ns.disableLog("ALL");

  const tracked: { threads: number, ttl: number }[] = getValue(ns, KEY) ?? [];

  const baseCost = ns.getScriptRam(SHARE_SCRIPT)
  if (baseCost < 1) {
    throw Error("wtf u do");
  }

  while (true) {
    const used = ns.getServerUsedRam();
    const max = ns.getServerMaxRam();
    const available = max - used;

    const sharable = Math.max(0, available - GB_RESERVED);
    const threads = Math.floor(sharable / baseCost);

    if (threads > 0) {
      ns.print("Running t=", threads, " share threads.")
      ns.run(SHARE_SCRIPT, threads);
      tracked.push({
        threads: threads,
        ttl: 10,
      })
    }

    await ns.sleep(1_000);
    tracked.forEach(obj => obj.ttl -= 1);
    while (tracked[0] && tracked[0].ttl < 1) {
      tracked.shift()
    }
    const text = `share.js - Sharing t=${tracked.reduce((total, obj) => total + obj.threads, 0)} power=${ns.getSharePower().toFixed(2)}`
    ns.ui.setTailTitle(text);
  }
}
