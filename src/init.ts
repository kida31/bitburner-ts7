import { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
    const SCRIPTS = ["startbb.js"] as const;
    for (const script of SCRIPTS) {
        if (!ns.isRunning(script)) {
            const pid = ns.run(script);
            ns.tprint(`Started '${script}' pid ${pid}`);
        }
    }
}
