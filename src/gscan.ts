import { NS } from "@ns";
import { scanAll } from "./lib/globalutils";

export async function main(ns: NS): Promise<void> {
    const servers = scanAll(ns);
    let str = "";
    servers.forEach(server => {
        str += "- " + server + "\n";
    });
    str += `Found ${servers.size} servers.`;
    ns.tprint(str);
}
