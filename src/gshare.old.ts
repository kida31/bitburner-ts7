import { NS } from "@ns";
import { getCluster, runOnCluster } from "./lib/cluster";

const RESERVE: ReservePolicy = { minPercentFree: 0.2, minGbFree: 100 };
const LOOP_SLEEP_MS = 5_000;
const DEPLOY_SLEEP_MS = 500;

export async function main(ns: NS): Promise<void> {
  const workload = selectWorkload(ns);
  ns.print(`INFO Trying to share ${workload.script}...`);

  let totalThreads = 0;
  while (true) {
    while (true) {
      const cluster = getCluster(ns, workload.ramPerThread);
      if (!reserveIntact(cluster.ramAvailable, cluster.ramMax, RESERVE)) break;

      const threads = findFit(ns, cluster, workload.ramPerThread, RESERVE);
      if (threads <= 0) break;

      const result = deploy(ns, workload.script, threads, workload.ramPerThread, cluster);
      if (!result) break;

      totalThreads += result.threads;
      await ns.sleep(DEPLOY_SLEEP_MS);
    }
    ns.print(`Shared ${totalThreads} threads of ${workload.script}.`);
    await ns.sleep(LOOP_SLEEP_MS);
  }
}

export interface DeployResult {
  pid: number;
  threads: number;
  remainingGb: number;
  remainingPct: number;
}

export function deploy(
  ns: NS,
  script: string,
  threads: number,
  ramPerThread: number,
  cluster: ClusterSnapshot,
): DeployResult | null {
  const ramUnit = ramPerThread * threads;
  const remaining = cluster.ramAvailable - ramUnit;
  const remainingPct = cluster.ramMax > 0 ? (remaining / cluster.ramMax) * 100 : 0;

  ns.print(`Shipping t=${threads} (${ramUnit.toFixed(2)}GB)`);
  ns.print(`Would leave ${remaining.toFixed(2)}GB ram = ${remainingPct.toFixed(1)}%`);

  const pid = runOnCluster(ns, script, { threadOrOptions: threads });
  return pid === 0 ? null : { pid, threads, remainingGb: remaining, remainingPct };
}

export type ClusterSnapshot = ReturnType<typeof getCluster>;

export interface ReservePolicy {
  minPercentFree: number;
  minGbFree: number;
}

/** Does `remainingRam` still leave the reserve intact? */
export function reserveIntact(
  remainingRam: number,
  ramMax: number,
  policy: ReservePolicy,
): boolean {
  if (ramMax <= 0) return false;
  return (
    remainingRam / ramMax > policy.minPercentFree &&
    remainingRam > policy.minGbFree
  );
}

/** Threads that fit on the single largest free host (runOnCluster is single-host). */
export function maxSingleHostThreads(
  cluster: ClusterSnapshot,
  ramPerThread: number,
): number {
  if (ramPerThread <= 0) return 0;
  const maxSingle = Math.max(0, ...cluster.servers.map(s => s.ramAvailable));
  return Math.floor(maxSingle / ramPerThread);
}

/**
 * Halve a batch size until it preserves the reserve. Starts at 1/10 of the
 * largest host's capacity, so every candidate already fits one host — no
 * per-host check is needed here.
 */
export function findFit(
  ns: NS,
  cluster: ClusterSnapshot,
  ramPerThread: number,
  policy: ReservePolicy,
): number {
  if (cluster.ramMax <= 0 || ramPerThread <= 0) return 0;

  const start = Math.floor(maxSingleHostThreads(cluster, ramPerThread) / 10);
  for (let t = start; t > 0; t = Math.floor(t / 2)) {
    ns.print(`try t=${t} (${ramPerThread * t}GB)`);
    if (reserveIntact(cluster.ramAvailable - ramPerThread * t, cluster.ramMax, policy)) {
      return t;
    }
  }
  return 0;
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