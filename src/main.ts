import { NS } from "@ns";
import { AUTOSTART_SCRIPTS, HEALTH_CHECK_SCRIPT } from "./lib/script-paths";

export async function main(ns: NS): Promise<void> {
    AUTOSTART_SCRIPTS.map((s) => s).forEach(deploy);

    await ns.sleep(1_000);
    deploy(HEALTH_CHECK_SCRIPT);

    // ---
    function deploy(script: string) {
        const pid = ns.run(script);
        if (pid === 0) {
            ns.tprint("ERROR Failed to start '", script, "'");
        }
    }
}
