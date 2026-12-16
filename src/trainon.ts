import { NS } from "@ns";
import { execOnCluster, getCluster } from "./lib/cluster";
import { GROW_SCRIPT } from "./lib/hacking/batch";
import { singleInstance } from "./lib/magic";

export async function main(ns: NS): Promise<void> {
  await singleInstance(ns, "force", { ignoreArgs: true })
  const target = ns.args[0] ?? "joesguns";
  while (true) {
    const r = ns.getScriptRam(GROW_SCRIPT);
    const c = getCluster(ns, r);
    const t = Math.floor(0.5 * c.ramAvailable / r);
    if (t > 0) {
      execOnCluster(ns, GROW_SCRIPT, { threadOrOptions: t, args: [target] })
    }
    await ns.sleep(500);
  }
}
