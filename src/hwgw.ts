import { NS } from "@ns";
import { planBatch } from "./lib/hacking/batch";
import { runOnCluster } from "./lib/cluster";
import { getPrepHeuristic, isPrepared } from "./lib/victimprep";

export async function main(ns: NS): Promise<void> {
  const target = ns.args[0] as string;

  if (!isPrepared(ns, target)) {
    const score = getPrepHeuristic(ns, target);
    ns.print(`INFO target fully not prepared. (score=${score}`);
    if (score < 0.9) {
      ns.print(`WARNING Aborting`)
      return;
    }
    ns.print(`INFO Proceeding.`);
  }

  const plan = planBatch(ns, target);

  ns.print(plan);
  ns.print("Expected time to finish: Delay+" + ns.getWeakenTime(target) / 1000)

  const pids = plan.map(p => runOnCluster(ns, p.script, {
    threadOrOptions: p.threads,
    args: p.args,
  }));

  if (pids.some(p => p === 0)) {
    const pending = pids.filter(p => p !== 0);
    ns.print("Some failed to start. Cancelling pending...", pending.length);
    pending.forEach(p => ns.kill(p));
  }
}
