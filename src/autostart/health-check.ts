import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import { PortStorage } from "../lib/portstorage";
import { STORAGE_SYNC_SCRIPT } from "/lib/script-paths";

type BTest = [action: () => boolean | Promise<boolean>, description: string, hint?: string];

export async function main(ns: NS) {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });

    const tests: BTest[] = [
        [async () => ns.scriptRunning(STORAGE_SYNC_SCRIPT), "storage online", "Check PortStorage"],
    ];

    const results = await Promise.all(
        tests.map(async ([action, description, hint]) => {
            let result = false;
            try {
                result = await action();
            } catch (error) {
                ns.print("ERROR\t", description, String(error));
            }
            if (result) {
                ns.print("SUCCESS\t", description);
            } else {
                ns.tprint("ERROR\t", description, hint ? `: ${hint}` : "");
                ns.print("ERROR\t", description, hint ? `: ${hint}` : "");
            }
            return result;
        }),
    );

    if (results.some((result) => !result)) {
        throw Error("Health Check failed. Check terminal.");
    }

    ns.tprint("SUCCESS all health checks passed");
    ns.print("SUCCESS all health checks passed");
}
