import { NS } from "@ns";
import { getCluster } from "./lib/cluster";

/** How often to re-evaluate the cluster. Share expires after ~10s, so >= 10s. */
const CHECK_INTERVAL_MS = 10_000;
/** Fraction of usable (post-reserve) RAM to fill each tick. */
const FILL_PERCENT = 0.8;
/** Always leave at least max(minPercentFree * ramMax, minGbFree) free. */
const RESERVE: ReservePolicy = { minPercentFree: 0.2, minGbFree: 100 };

export interface ReservePolicy {
  /** Minimum fraction of total RAM that must remain free (0..1). */
  minPercentFree: number;
  /** Minimum absolute GB that must remain free. */
  minGbFree: number;
}

export interface Workload {
  script: string;
  ramPerThread: number;
}

/** Pick what the swarm should run. Swap this to change the workload. */
export function selectWorkload(ns: NS): Workload {
  const script = "scripts/share.js";
  return { script, ramPerThread: ns.getScriptRam(script) };
}

/** Free RAM after honoring the reserve policy (the more restrictive bound wins). */
export function usableRam(
  availableGb: number,
  maxGb: number,
  policy: ReservePolicy,
): number {
  const reserveGb = Math.max(policy.minGbFree, maxGb * policy.minPercentFree);
  return Math.max(0, availableGb - reserveGb);
}

/** Threads to deploy so that FILL_PERCENT of `usableGb` is used. */
export function threadsToDeploy(usableGb: number, ramPerThread: number): number {
  if (ramPerThread <= 0) return 0;
  return Math.floor((usableGb * FILL_PERCENT) / ramPerThread);
}

export async function main(ns: NS): Promise<void> {
  const workload = selectWorkload(ns);
  ns.print(`INFO Sharing ${workload.script} every ${CHECK_INTERVAL_MS}ms`);

  while (true) {
    const cluster = getCluster(ns, workload.ramPerThread);
    const usable = usableRam(cluster.ramAvailable, cluster.ramMax, RESERVE);
    const threads = threadsToDeploy(usable, workload.ramPerThread);

    if (threads > 0) {
      const deployed = deploy(ns, workload.script, threads);
      ns.print(
        `Filled ${deployed}/${threads} threads (usable=${usable.toFixed(2)}GB, ` +
        `free=${cluster.ramAvailable.toFixed(2)}GB)`,
      );
    } else {
      ns.print(`Skipping: usable=${usable.toFixed(2)}GB, no threads fit.`);
    }

    await ns.sleep(CHECK_INTERVAL_MS);
  }
}

/**
 * Deploy `threads` of `script` across the cluster; return how many launched.
 *
 * TODO: split `threads` across hosts (respecting per-host free RAM) and call
 * `runOnCluster` for each. Because share expires after ~10s, perfect packing
 * isn't required — under-deploying on a tick just means the next tick tops up.
 */
export function deploy(ns: NS, script: string, threads: number): number {
  ns.print(`TODO deploy ${threads} threads of ${script}`);
  return 0;
}