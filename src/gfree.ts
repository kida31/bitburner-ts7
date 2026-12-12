import { NS, ScriptArg } from "@ns";
import { getCluster } from "/lib/cluster";

function toRam(ns: NS, ref: ScriptArg): number {
    if (typeof(ref) === "string") {
        return ns.getScriptRam(ref);
    } else if(typeof(ref) === "number") {
        return ref;
    } else {
        throw TypeError("Expected number or string.")
    }
}

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    const unit = ns.args[0] ? toRam(ns, ns.args[0]) : 0;

    const cluster = getCluster(ns, unit);
    let str = cluster.servers.map(({hostname, ...info}) => {
        const usedPc = info.ramUsed / info.ramMax;
        return `${hostname}\n    Total:\t${info.ramMax}GB\n    Used:\t${info.ramUsed}GB (${usedPc.toPrecision(2)}%)\n    Available:\t${info.ramAvailable}GB`
    }).join("\n");

    const usedPcAll = cluster.ramUsed / cluster.ramMax * 100;
    ns.tprint(
        "\n",
        str,
        "\n======",
        `\nTotal:\t\t${cluster.ramMax}GB`,
        `\nUsed:\t\t${cluster.ramUsed}GB (${usedPcAll.toPrecision(2)}%)`,
        `\nAvailable:\t${cluster.ramAvailable}GB`,
        `\n# servers:\t${cluster.servers.length}`);
}
