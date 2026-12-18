import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import { PORT_COM_SCRIPT } from "/lib/script-paths";

export async function main(ns: NS) {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });

    const tests: BTest[] = [
        [
            () => ns.isRunning(PORT_COM_SCRIPT, "home"),
            "port communication online",
            "Start the script from home.",
        ],
    ];

    if (runTests(ns, tests).some((t) => !t)) {
        throw Error("Health Check failed. Check terminal.");
    }

    ns.tprint("SUCCESS all health checks passed");
    ns.print("SUCCESS all health checks passed");

    // definitions
    type BTest = [action: () => boolean, description: string, hint?: string];
    function runTests(ns: NS, tests: BTest[]) {
        return tests.map(([action, description, hint]) => {
            const result = action();
            if (result) {
                ns.print("SUCCESS\t", description);
            } else {
                ns.tprint("ERROR\t", description, hint ? `: ${hint}` : "");
                ns.print("ERROR\t", description, hint ? `: ${hint}` : "");
            }
            return result;
        });
    }
}
