import { NS } from "@ns";
import { promiseAll } from "./lib/portcom";
import { runOnCluster } from "./lib/cluster";

export async function main(ns: NS): Promise<void> {
  ns.disableLog("ALL");

  const SCRIPT_NAME = "scripts/waitX.js";
  // const pids = [
  //   runOnCluster(ns, SCRIPT_NAME, undefined, 1),
  // ].filter(pid => !!pid);
  // if (pids.length !== 4) {
  //   ns.tprint("ERROR failed to start.", pids.length);
  // }
  // const results = await promiseAll(ns, pids);
  // ns.tprint("Done ", results);
  runOnCluster(ns, SCRIPT_NAME, { args: [5] })
}
