import { NS } from "@ns";
import { isPrepared } from "./targeting";
import { execTransaction, planHWGW } from "./batch";

export function hwgw(ns: NS, targetName: string, hackFraction: number) {
    if (!isPrepared(ns.getServer(targetName))) {
        ns.print(`WARNING Target ${targetName} is not ready`);
        // throw new InvalidTargetError(`Target ${targetName} is not ready`);
    }

    const plan = planHWGW(ns, targetName, hackFraction);

    const results = execTransaction(ns, plan);

    return results.map((d, i) => ({
        ...plan[i],
        processes: d,
    }));
}

class InvalidTargetError extends Error {}

class ExecError extends Error {}
