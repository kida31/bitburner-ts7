import { NS } from "@ns";
import { writePort } from "/lib/portcom";

export async function main(ns: NS): Promise<void> {
    ns.tprint(`Hello, ${ns.getHostname()}. I'm sleeping for afew s.`);

    const timeSeconds = ns.args[0] as number;
    // await ns.sleep(timeSeconds * 1000);
    writePort(ns, timeSeconds);
}
