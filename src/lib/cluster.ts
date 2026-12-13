import { NS, ScriptArg } from "@ns";
import { scanAll } from "./globalutils";

type ServerRamInfo = {
    hostname: string,
    ramMax: number,
    ramUsed: number,
    ramAvailable: number,
    ramReserved?: number,
}

export type Cluster = {
    ramMax: number;
    ramUsed: number;
    ramAvailable: number;
    servers: ServerRamInfo[];
}

const RESERVED_RAM: {
    [hostname: string]: number | undefined
} = {
    "home": 1024 * 2,
}

function sumArray(arr: number[]): number {
    return arr.reduce((total, num) => total + num, 0);
}

export function getCluster(ns: NS, minimalRamUnit?: number): Cluster {
    const servers = Array.from(scanAll(ns))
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
    threadOrOptions?: Parameters<NS["exec"]>[2];
    args?: ScriptArg[];
};

export function runOnCluster(ns: NS, script: string, opts: ClusterRunOptions = {}): number {
    const {
        threadOrOptions = 1,
        args = [],
    } = opts;
    ns.disableLog("ALL");

    if (!ns.fileExists(script, "home")) {
        throw Error(`[cluster:script-missing] '${script}' not found on home`);
    }

    const threads = typeof threadOrOptions === "number" ? threadOrOptions : (threadOrOptions.threads ?? 1);
    if (!Number.isInteger(threads) || threads < 1) {
        throw Error(`[cluster:bad-threads] invalid thread count ${threads} for '${script}'`);
    }

    const scriptRamBase = ns.getScriptRam(script, "home");
    if (!(scriptRamBase > 0)) {
        throw Error(`[cluster:script-zero-ram] '${script}' costs ${scriptRamBase}GB on home (not a script?)`);
    }
    const scriptRam = scriptRamBase * threads;

    const cluster = getCluster(ns, scriptRam);

    // Target logic. Pick smallest available RAM space that fits workload
    cluster.servers.sort((a, b) => a.ramAvailable - b.ramAvailable); // Ascending available
    if (cluster.ramAvailable < scriptRam || cluster.servers.length === 0) {
        ns.print(`WARN [cluster:no-fit] '${script}' x${threads} needs ${scriptRam}GB, cluster free ${cluster.ramAvailable}GB (${cluster.servers.length} rooted servers)`);
        return 0;
    }

    // ASSERTION DEBUG
    if (cluster.servers.filter(s => s.ramAvailable >= scriptRam).length === 0 && cluster.ramAvailable > 0) {
        throw Error("SOMETHING WENT WRONG");
    }

    const destination = cluster.servers.filter(s => s.ramAvailable >= scriptRam)[0];
    // End Target

    const freeRam = destination.ramMax - destination.ramUsed;
    if (freeRam < scriptRam) {
        ns.print(`WARN [cluster:dest-too-small] '${script}' x${threads} needs ${scriptRam}GB, ${destination.hostname} free ${freeRam}GB`);
        return 0;
    }

    if (destination.hostname !== "home" && !ns.scp(script, destination.hostname, "home")) {
        throw Error(`[cluster:scp-failed] '${script}' home -> ${destination.hostname}`);
    }

    if (!ns.fileExists(script, destination.hostname)) {
        throw Error(`[cluster:script-missing] '${script}' not on ${destination.hostname} after scp`);
    }

    ns.print(`Running '${script}' (${scriptRam}GB) on ${destination.hostname} (${destination.ramUsed}/${destination.ramMax}GB) x${threads} args:${JSON.stringify(args)}`);
    let pid: number;
    try {
        pid = ns.exec(script, destination.hostname, threadOrOptions, ...args);
    } catch (e) {
        throw Error(`[cluster:exec-threw] '${script}' x${threads} on ${destination.hostname}: ${e instanceof Error ? e.message : e}`);
    }
    if (pid === 0) {
        throw Error(`[cluster:exec-failed] '${script}' x${threads} on ${destination.hostname} (needs ${scriptRam}GB, free ${freeRam}GB) args=${JSON.stringify(args)}`);
    }
    return pid;
}


export function execOnCluster(ns: NS, script: string, opts: ClusterRunOptions = {}): number[] {
    const {
        threadOrOptions = 1,
        args = [],
    } = opts;
    ns.disableLog("ALL");

    if (!ns.fileExists(script, "home")) {
        throw Error(`[cluster:script-missing] '${script}' not found on home`);
    }

    const threads = typeof threadOrOptions === "number" ? threadOrOptions : (threadOrOptions.threads ?? 1);
    if (!Number.isInteger(threads) || threads < 1) {
        throw Error(`[cluster:bad-threads] invalid thread count ${threads} for '${script}'`);
    }

    const scriptRamBase = ns.getScriptRam(script, "home");
    if (!(scriptRamBase > 0)) {
        throw Error(`[cluster:script-zero-ram] '${script}' costs ${scriptRamBase}GB on home (not a script?)`);
    }
    const workloadRam = scriptRamBase * threads;

    const cluster = getCluster(ns, scriptRamBase);

    // Target logic. Pick smallest available RAM space that fits workload
    cluster.servers.sort((a, b) => a.ramAvailable - b.ramAvailable); // Ascending available
    if (cluster.ramAvailable < workloadRam || cluster.servers.length === 0) {
        ns.print(`WARN [cluster:no-fit] '${script}' x${threads} needs ${workloadRam}GB, cluster free ${cluster.ramAvailable}GB (${cluster.servers.length} rooted servers)`);
        return [];
    }

    let threadsTodo = threads;
    const pids: number[] = [];
    while (threadsTodo > 0) {
        const cluster = getCluster(ns, scriptRamBase);
        cluster.servers = cluster.servers.filter(s => s.ramAvailable > 0);
        const destination = cluster.servers.filter(s => s.ramAvailable >= scriptRamBase)[0];

        if (!!!destination) {
            throw Error(`[cluster:] Expected a viable host. Got undefined.\n`
                + `Workload:${ns.format.ram(workloadRam)} / ${ns.format.ram(cluster.ramAvailable)}\n`
                + `${pids}`
                + JSON.stringify(cluster));
        }

        const thisThreads = Math.min(threadsTodo, Math.floor(destination.ramAvailable / scriptRamBase));

        if (thisThreads === 0) {
            throw Error(`[cluster:distributed-failed] RAM Thread fit failed.`);
        }

        if (destination.hostname !== "home" && !ns.scp(script, destination.hostname, "home")) {
            throw Error(`[cluster:scp-failed] '${script}' home -> ${destination.hostname}`);
        }

        if (!ns.fileExists(script, destination.hostname)) {
            throw Error(`[cluster:script-missing] '${script}' not on ${destination.hostname} after scp`);
        }
        const thisWorkload = scriptRamBase * thisThreads;

        ns.print(`Running '${script}' (${thisWorkload}GB) on ${destination.hostname} (${destination.ramUsed}/${destination.ramMax}GB) x${threads} args:${JSON.stringify(args)}`);

        let pid: number;
        try {
            pid = ns.exec(script, destination.hostname, thisThreads, ...args);
        } catch (e) {
            throw Error(`[cluster:exec-threw] '${script}' x${threads} on ${destination.hostname}: ${e instanceof Error ? e.message : e}`);
        }
        if (pid === 0) {
            throw Error(`[cluster:exec-failed] '${script}' x${threads} on ${destination.hostname} (needs ${workloadRam}GB, free ${destination.ramAvailable}GB) args=${JSON.stringify(args)}`);
        }
        pids.push(pid);
        threadsTodo -= thisThreads;
    }

    return pids;
}

