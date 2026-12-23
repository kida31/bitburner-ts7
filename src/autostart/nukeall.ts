import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import { scanAll } from "/lib/globalutils";


export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force");
    ns.disableLog("ALL");

    while (true) {
        const results = nukeAll(ns);
        if (results.nuke > 0) {
            ns.tprint("INFO new targets rooted:\n", results)
            await ns.sleep(1 * 10 * 1000);
        } else {
            ns.print("INFO ", results)
            await ns.sleep(1 * 30 * 1000);
        }
    }
}

function nukeAll(ns: NS) {
    const servers = scanAll(ns);

    const successes = {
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