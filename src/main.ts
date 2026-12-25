import { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
    const scripts = ns.ls("home").filter((path) => path.startsWith("autostart"));
    scripts.forEach(deploy);

    function deploy(script: string) {
        const pid = ns.run(script);
        if (pid === 0) {
            ns.tprint("ERROR Failed to start '", script, "'");
        }
    }
}
