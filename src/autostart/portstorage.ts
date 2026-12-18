import { NS } from "@ns";
import { startPortStorage } from "/lib/communication/portstorage";
import { singleInstance } from "/lib/magic";

export async function main(ns: NS) {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });
    await startPortStorage(ns);
}
