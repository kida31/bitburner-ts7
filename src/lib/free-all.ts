import { NS } from "@ns";
import { FindAllServers } from "./find-all";

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    const usableServers = Array.from(FindAllServers(ns)).filter(s => ns.getServer(s).hasAdminRights);
    let totalAll = 0;
    let usedAll = 0;
    let availableAll = 0;

    let str = usableServers.map(s => {
        const total = ns.getServerMaxRam(s);
        const used = ns.getServerUsedRam(s);
        const available = total - used;
        const usedPc = used / total * 100;

        totalAll += total;
        usedAll += used;
        availableAll += available;
        return `${s}\n    Total:\t${total}GB\n    Used:\t${used}GB (${usedPc.toPrecision(2)}%)\n    Available:\t${available}GB`
    }).join("\n");

    const usedPcAll = usedAll / totalAll * 100;
    ns.tprint(
        "\n",
        str,
        "\n======",
        `\nTotal:\t\t${totalAll}GB`,
        `\nUsed:\t\t${usedAll}GB (${usedPcAll.toPrecision(2)}%)`,
        `\nAvailable:\t${availableAll}GB`);
}
