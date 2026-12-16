/**
 * Utility "hooks" (react) or "magic command" (jupyter) to quickly modify script behaviour
 */
import { NS } from "@ns";
import { psAll } from "./globalutils";

type SingleInstanceOptions = {
    verbose?: boolean; // default: false
    context?: "global" | "server"; // unique globally or per server instance; default: global
    ignoreArgs?: boolean; // considers other scripts "the same" regardless of their arguments. (only script name)
}

/** Behaviour to limit script to a single instance. */
export async function singleInstance(
    ns: NS,
    mode: "force" | "ignore" | "prompt",
    options: SingleInstanceOptions = {},

): Promise<void> {
    const {
        verbose = false,
        context = "global",
        ignoreArgs = false,
    } = options;

    const thisName = ns.getScriptName();
    const thisPid = ns.pid;
    const thisHostname = ns.getHostname();

    // Other processes
    const psList = psAll(ns).filter(p =>
        p.filename === thisName &&
        p.pid !== thisPid &&
        (ignoreArgs || JSON.stringify(p.args) === JSON.stringify(ns.args)) &&
        (context === "global" || p.hostname === thisHostname)
    );

    if (psList.length === 0) return;

    let forceLatest: boolean;

    switch (mode) {
        case "force":
            forceLatest = true;
            break;
        case "ignore":
            forceLatest = false;
            break;
        case "prompt":
            if (verbose) ns.print("An instance of this script is already running. Prompting for 'force/ignore'.");
            forceLatest = await ns.prompt("An instance of this script is already running.\nKeep latest script instance and kill old instance?", { type: "boolean" }) as boolean;
            break;
        default: {
            throw new Error(`Unknown single-instance mode: ${mode}`);
        }
    }

    if (forceLatest) {
        if (verbose) ns.print("An instance of this script is already running. Kill old instances.");
        psList.forEach(p => ns.kill(p.pid));
    } else {
        if (verbose) ns.print("An instance of this script is already running. Ignoring new script instance.");
        ns.exit();
    }
}
