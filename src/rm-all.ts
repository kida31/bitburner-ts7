import { NS } from "@ns";

export async function main(ns: NS) {
    ns.disableLog("ALL");
    if (ns.self().server !== "home") {
        throw Error("Can only run from 'home'");
    }

    const { force } = ns.flags([["force", false]]);

    const files = ns.ls();
    if (!force as boolean) {
        ns.tprint("WARNING You are about to delete the following files:\n", files.join("\n"));
        ns.tprint("ERROR Run command with --force to apply");
    } else {
        ns.tprint("WARNING You are about to delete the following files:\n", files.join("\n"));
        const confirmed = (await ns.prompt("Are you sure?")) as boolean;
        if (confirmed) {
            for (const f of files) {
                ns.rm(f);
            }
        }
    }
}
