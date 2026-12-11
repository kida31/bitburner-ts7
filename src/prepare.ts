import { NS } from "@ns";
import { prepareGrowth, prepareSecurity } from "./lib/victimprep";

export async function main(ns: NS): Promise<void> {
  ns.disableLog("ALL");
  const target = ns.args[0] as string ?? ns.getHostname();
  
  await prepareSecurity(ns, target);
  await prepareGrowth(ns, target);
  await prepareSecurity(ns, target);
}
