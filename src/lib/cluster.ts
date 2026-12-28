import { NS, RunOptions, ScriptArg, Server } from "@ns";
import { scanAll } from "./globalutils";

type ServerRamInfo = {
    hostname: string;
    ramMax: number;
    ramUsed: number;
    ramAvailable: number;
    ramReserved?: number;
    cores?: Server["cpuCores"];
};

type ClusterInfo = {
    ramMax: number;
    ramUsed: number;
    ramAvailable: number;
    servers: ServerRamInfo[];
};

type ClusterRunOptions = {
    threadOrOptions?: Parameters<NS["exec"]>[2];
    args?: ScriptArg[];
    allowPartial?: boolean;
};

const RESERVED_RAM: {
    [hostname: string]: number | undefined;
} = {
    home: 64,
};

function sumArray(arr: number[]): number {
    return arr.reduce((total, num) => total + num, 0);
}

export function getCluster(ns: NS, minimalRamUnit?: number): ClusterInfo {
    const servers = Array.from(scanAll(ns))
        .filter((s) => ns.hasRootAccess(s))
        .map((hostname) => ({
            hostname,
            maxRam: ns.getServerMaxRam(hostname),
            ramUsed: ns.getServerUsedRam(hostname),
        }));
        

    const ramPerServer: ClusterInfo["servers"] = servers.map((s) => {
        const ramReserved = RESERVED_RAM[s.hostname] ?? 0;
        const ramMax = Math.max(s.maxRam - ramReserved, 0);
        const ramUsed = s.ramUsed;
        const rawAvailable = Math.max(ramMax - ramUsed, 0);

        const limitedRamAvailable = quantizeValue(rawAvailable, minimalRamUnit);

        return {
            hostname: s.hostname,
            ramMax,
            ramUsed,
            ramAvailable: limitedRamAvailable,
            ramReserved,
        };
    });

    return {
        ramMax: sumArray(ramPerServer.map((s) => s.ramMax)),
        ramUsed: sumArray(ramPerServer.map((s) => s.ramUsed)),
        ramAvailable: sumArray(ramPerServer.map((s) => s.ramAvailable)),
        servers: ramPerServer,
    };

    function quantizeValue(value: number, unit?: number): number {
        if (!unit) {
            return value;
        }
        return Math.floor(value / unit) * unit;
    }
}

// --- Validation helpers ---

// Overload #1
function resolveThreadOrOptions(
    script: string,
    threads: number,
): { threads: number; options?: never };

// Overload #2
function resolveThreadOrOptions(
    script: string,
    threadOrOptions: RunOptions | undefined,
): { threads: number; options: Omit<RunOptions, "threads"> | undefined };

// Overload #3
function resolveThreadOrOptions(
    script: string,
    threadOrOptions: number | RunOptions | undefined,
): { threads: number; options?: Omit<RunOptions, "threads"> };

function resolveThreadOrOptions(
    script: string,
    threadOrOptions: number | RunOptions | undefined,
): { threads: number; options?: Omit<RunOptions, "threads"> } {
    const { threads = 1, ...options } =
        typeof threadOrOptions === "number"
            ? { threads: threadOrOptions }
            : (threadOrOptions ?? {});

    if (!Number.isInteger(threads) || threads < 1) {
        throw Error(`[cluster:bad-threads] invalid thread count ${threads} for '${script}'`);
    }

    return Object.keys(options).length === 0 ? { threads } : { threads, options };
}

function assertScriptExistsOnHome(ns: NS, script: string): void {
    if (!ns.fileExists(script, "home")) {
        throw Error(`[cluster:script-missing] '${script}' not found on home`);
    }
}

function getScriptRamBase(ns: NS, script: string): number {
    const ram = ns.getScriptRam(script, "home");
    if (!(ram > 0)) {
        throw Error(`[cluster:script-zero-ram] '${script}' costs ${ram}GB on home (not a script?)`);
    }
    return ram;
}

/**
 * Early-out check before we even try to distribute. Returns false (after printing
 * a WARN) when the cluster can't satisfy the requested mode.
 */
function clusterCanFit(
    ns: NS,
    cluster: ClusterInfo,
    script: string,
    threads: number,
    scriptRamBase: number,
    workloadRam: number,
    allowPartial: boolean,
): boolean {
    if (allowPartial) {
        if (cluster.ramAvailable < scriptRamBase || cluster.servers.length === 0) {
            ns.print(
                `WARN [cluster:no-fit-partial] '${script}' needs at least ${scriptRamBase}GB, ` +
                    `cluster free ${cluster.ramAvailable}GB (${cluster.servers.length} rooted servers)`,
            );
            return false;
        }
    } else if (cluster.ramAvailable < workloadRam) {
        ns.print(
            `WARN [cluster:no-fit] '${script}' x${threads} needs ${workloadRam}GB, ` +
                `cluster free ${cluster.ramAvailable}GB rooted servers)`,
        );
        return false;
    }
    return true;
}

// --- Per-iteration selection / placement helpers ---

function filterAvailableServers(cluster: ClusterInfo): void {
    cluster.servers = cluster.servers.filter((s) => s.ramAvailable > 0);
}

function pickDestination(cluster: ClusterInfo, scriptRamBase: number): ServerRamInfo | undefined {
    return cluster.servers.sort(putHomeLast).find((s) => s.ramAvailable >= scriptRamBase);
}

function ensureScriptOnHost(ns: NS, script: string, hostname: string): void {
    if (hostname !== "home" && !ns.scp(script, hostname, "home")) {
        throw Error(`[cluster:scp-failed] '${script}' home -> ${hostname}`);
    }
    if (!ns.fileExists(script, hostname)) {
        throw Error(`[cluster:script-missing] '${script}' not on ${hostname} after scp`);
    }
}

/**
 * Single-host exec with centralized error handling. Caller is expected to have
 * already verified RAM availability; we only translate ns.exec's failure modes.
 */
function execThreadsOnHost({
    ns,
    script,
    hostname,
    threads,
    workloadRam,
    freeRam,
    args,
    options,
}: {
    ns: NS;
    script: string;
    hostname: string;
    threads: number;
    workloadRam: number;
    freeRam: number;
    args: ScriptArg[];
    options: Omit<RunOptions, "threads"> | undefined;
}): number {
    let pid: number;
    try {
        pid = ns.exec(script, hostname, { ...options, threads }, ...args);
    } catch (e) {
        throw Error(
            `[cluster:exec-threw] '${script}' x${threads} on ${hostname}: ` +
                `${e instanceof Error ? e.message : e}`,
        );
    }
    if (pid === 0) {
        throw Error(
            `[cluster:exec-failed] '${script}' x${threads} on ${hostname} ` +
                `(needs ${workloadRam}GB, free ${freeRam}GB) args=${JSON.stringify(args)}`,
        );
    }
    return pid;
}

function putHomeLast(a: ServerRamInfo, b: ServerRamInfo) {
    if (a.hostname === "home") return 1;
    if (b.hostname === "home") return -1;

    return a.ramAvailable - b.ramAvailable;
}

// --- Distribution loop ---

function distributeAcrossCluster({
    ns,
    script,
    totalThreads,
    scriptRamBase,
    workloadRam,
    args,
    allowPartial,
    log = false,
    options,
}: {
    ns: NS;
    script: string;
    totalThreads: number;
    scriptRamBase: number;
    workloadRam: number;
    args: ScriptArg[];
    allowPartial: boolean;
    log?: boolean;
    options: Omit<RunOptions, "threads"> | undefined;
}) {
    const pids: number[] = [];
    let threadsTodo = totalThreads;

    while (threadsTodo > 0) {
        const cluster = getCluster(ns, scriptRamBase);
        filterAvailableServers(cluster);
        const destination = pickDestination(cluster, scriptRamBase);

        // Preserved ordering: the "out of RAM, bail early" check runs even when
        // destination is undefined, so partial runs can exit cleanly.
        if (cluster.ramAvailable < 1 && allowPartial) {
            break;
        }

        if (!destination) {
            throw Error(
                `[cluster:] Expected a viable host. Got undefined.\n` +
                    `Workload:${ns.format.ram(workloadRam)} / ${ns.format.ram(cluster.ramAvailable)}\n` +
                    `${pids}` +
                    JSON.stringify(cluster),
            );
        }

        const thisThreads = Math.min(
            threadsTodo,
            Math.floor(destination.ramAvailable / scriptRamBase),
        );
        if (thisThreads === 0) {
            throw Error(`[cluster:distributed-failed] RAM Thread fit failed.`);
        }

        ensureScriptOnHost(ns, script, destination.hostname);

        const thisWorkload = scriptRamBase * thisThreads;
        if (log) {
            ns.print(
                `Running '${script}' (${thisWorkload}GB) on ${destination.hostname} ` +
                    `(${destination.ramUsed}/${destination.ramMax}GB) x${thisThreads} ` +
                    `args:${JSON.stringify(args)}`,
            );
        }

        const pid = execThreadsOnHost({
            ns,
            script,
            hostname: destination.hostname,
            threads: thisThreads,
            workloadRam: thisWorkload,
            freeRam: destination.ramAvailable,
            args,
            options,
        });
        pids.push(pid);

        threadsTodo -= thisThreads;
    }

    return pids;
}

// --- Public entry point ---

/** Executes script with options on the cluster.
 * Returns resulting process ids
 * */
export function execOnCluster(ns: NS, script: string, opts: ClusterRunOptions = {}): number[] {
    const { threadOrOptions, args = [], allowPartial = false } = opts;
    ns.disableLog("ALL");

    assertScriptExistsOnHome(ns, script);
    const { threads, options } = resolveThreadOrOptions(script, threadOrOptions);
    const scriptRamBase = getScriptRamBase(ns, script);
    const workloadRam = scriptRamBase * threads;

    // NOTE: preserved from original. This sort mutates the object returned by
    // getCluster, but the loop below always re-fetches & re-filters, so it's
    // effectively dead. Kept to avoid any chance of behavior change in case
    // getCluster caches/returns a shared reference.
    const cluster = getCluster(ns, scriptRamBase);
    cluster.servers.sort((a, b) => a.ramAvailable - b.ramAvailable);

    if (!clusterCanFit(ns, cluster, script, threads, scriptRamBase, workloadRam, allowPartial)) {
        return [];
    }

    return distributeAcrossCluster({
        ns,
        script,
        totalThreads: threads,
        scriptRamBase,
        workloadRam,
        args,
        allowPartial,
        options,
    });
}
