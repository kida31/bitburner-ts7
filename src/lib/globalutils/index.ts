import { NS, ProcessInfo } from "@ns";
export * from "./connections";

type ProcessInfoPlus = ProcessInfo & { hostname: string }

export function psAll(ns: NS): ProcessInfoPlus[] {
    return Array.from(scanAll(ns))
        .flatMap(hostname =>
            ns.ps(hostname)
                .map(p => ({ ...p, hostname })));
}

/**
 * Returns all reachable servers, starting from home.
 * @param ns 
 * @returns A set of all reachable servers (includes home)
 */
export function scanAll(ns: NS): Set<string> {
    const todo: string[] = ["home"];
    const scanned = new Set<string>();
    while (todo.length > 0) {
        const srv = todo.shift()!;
        const neighbours = ns.scan(srv);
        scanned.add(srv);

        neighbours.forEach(s => {
            if (!scanned.has(s)) {
                todo.push(s);
            }
        });
    }

    return scanned;
}

export function nukeAll(ns: NS): Record<string, number> {
    const servers = scanAll(ns);

    const successes: Record<string, number> = {
        brutessh: 0,
        ftpcrack: 0,
        relaysmtp: 0,
        httpworm: 0,
        sqlinject: 0,
        nuke: 0,
    };

    servers.forEach(sName => {
        const sInfo = ns.getServer(sName);

        if (!sInfo.sshPortOpen && ns.fileExists("BruteSSH.exe", "home")) {
            ns.brutessh(sName);
            ns.print(`${sName} > brutessh`);
            successes.brutessh++;
        }

        if (!sInfo.ftpPortOpen && ns.fileExists("FTPCrack.exe", "home")) {
            ns.ftpcrack(sName);
            ns.print(`${sName} > ftpcrack`);
            successes.ftpcrack++;
        }

        if (!sInfo.smtpPortOpen && ns.fileExists("relaySMTP.exe", "home")) {
            ns.relaysmtp(sName);
            ns.print(`${sName} > relaysmtp`);
            successes.relaysmtp++;
        }

        if (!sInfo.httpPortOpen && ns.fileExists("HTTPWorm.exe", "home")) {
            ns.httpworm(sName);
            ns.print(`${sName} > httpworm`);
            successes.httpworm++;
        }

        if (!sInfo.sqlPortOpen && ns.fileExists("SQLInject.exe", "home")) {
            ns.sqlinject(sName);
            ns.print(`${sName} > sqlinject`);
            successes.sqlinject++;
        }

        if (!sInfo.hasAdminRights) {
            ns.nuke(sName);
            if (ns.hasRootAccess(sName)) {
                ns.print(`${sName} > nuke`);
                successes.nuke++;
            }
        }
    });

    return successes;
}


