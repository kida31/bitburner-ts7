import { NS } from "@ns";
import { singleInstance } from "/lib/magic";

type BTest = [action: () => boolean | Promise<boolean>, description: string, hint?: string];

const ESSENTIAL_SCRIPT_INDEX_UP_TO_EXCL = 10;

export async function main(ns: NS) {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });

    const tests: BTest[] = ns
        .ls("home")
        .filter((fname) => fname.startsWith("autostart"))
        .filter((fname) => parseInt(fname[0]) < ESSENTIAL_SCRIPT_INDEX_UP_TO_EXCL)
        .map((fname) => [async () => ns.scriptRunning(fname), fname]);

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
