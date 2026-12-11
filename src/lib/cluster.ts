import { NS, ScriptArg } from "@ns";
import { FindAllServers } from "/lib/find-all";

type ServerRamInfo = {
    hostname: string,
    ramMax: number,
    ramUsed: number,
    ramAvailable: number,
    reserved?: number,
}

export type Cluster = {
    ramMax: number,
    ramUsed: number,
    ramAvailable: number,
    servers: ServerRamInfo[];
}

const RESERVED_RAM: {
    [hostname: string]: number | undefined
} = {
    "home": 64,
}

function sumArray(arr: number[]): number {
    return arr.reduce((total, num) => total + num, 0);
}

export function getCluster(ns: NS, minimalRamUnit?: number): Cluster {
    const servers = Array.from(FindAllServers(ns))
        .filter(s => ns.hasRootAccess(s))
        .map(s => ns.getServer(s));

    const ramPerServer: Cluster["servers"] = servers.map(s => {
        const ramReserved = RESERVED_RAM[s.hostname] ?? 0;
        const ramMax = Math.max(s.maxRam - ramReserved, 0);
        const ramUsed = s.ramUsed;
        const rawAvailable = Math.max(ramMax - ramUsed, 0);

        const ramAvailable = quantizeValue(rawAvailable, minimalRamUnit);

        return { hostname: s.hostname, ramMax, ramUsed, ramAvailable, ramReserved }
    });

    return {
        ramMax: sumArray(Object.values(ramPerServer).map(s => s.ramMax)),
        ramUsed: sumArray(Object.values(ramPerServer).map(s => s.ramUsed)),
        ramAvailable: sumArray(Object.values(ramPerServer).map(s => s.ramAvailable)),
        servers: ramPerServer
    }

    function quantizeValue(value: number, unit?: number): number {
        if (!unit) {
            return value;
        }
        return Math.floor(value / unit) * unit;
    }
}

type ClusterRunOptions = {
    threadOrOptions?: Parameters<NS["exec"]>[2],
    args?: ScriptArg[]
};

export function runOnCluster(ns: NS, script: string, opts?: ClusterRunOptions): number {
    const threadOrOptions = opts?.threadOrOptions ?? 1;
    const args = opts?.args ?? [];

    ns.disableLog("ALL");
    if (!ns.fileExists(script, "home")) {
        ns.print(`ERROR Script ${script} does not exist on home.`);
        ns.exit();
    }

    const threadMulti = typeof threadOrOptions === "number" ? threadOrOptions : 1;
    const scriptRam = ns.getScriptRam(script) * threadMulti;

    const cluster = getCluster(ns, scriptRam);
    cluster.servers.sort((a, b) => b.ramAvailable - a.ramAvailable); // Descending available
    if (cluster.servers.length === 0 || cluster.ramAvailable < 1) {
        ns.print(`INFO No machine available. (RAM needed: ${scriptRam}, available:${cluster.ramAvailable}`);
        return 0;
    }

    // Most idle server
    const destination = cluster.servers[0];

    if (destination.hostname === "home") {

    } else {
        ns.print("Copying script to destination...");
        if (!ns.scp(script, destination.hostname, ns.getHostname())) {
            throw Error(`Script failed to copy ${script}:home:${destination.hostname}`);
        }
    }

    if (!ns.fileExists(script, destination.hostname)) {
        throw Error(`Still no script on ${destination.hostname}`);
    }

    ns.print(`Running '${script}' (${scriptRam}GB) on ${destination.hostname} (${destination.ramUsed}/${destination.ramMax}GB) args:${args ?? []}`)
    ns.enableLog("ALL")
    try {
        const pid = ns.exec(script, destination.hostname, threadOrOptions, ...args);
        if (pid === 0) {
            ns.tprint("ERROR ", ns.fileExists(script, destination.hostname), threadOrOptions, args);
            ns.tprint("INFO ", cluster.ramAvailable, "?", scriptRam);
            throw Error("idunnowhythishappens");
        }
        return pid;
    } catch (e) {
        ns.tprint("ERROR ", e);
        ns.exit();
    }
}

