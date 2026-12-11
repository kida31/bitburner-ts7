import { NS, ScriptArg } from "@ns";
import { runOnCluster } from "./lib/cluster";

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    if (ns.args.length == 0) {
        ns.tprint("ERROR Missing script name parameter");
        ns.exit();
    }

    const [scriptName, ...args] = ns.args;
    assertScriptName(ns, scriptName);
    const pid = runOnCluster(ns, scriptName, { args });
    if (pid === 0) {
        ns.tprint("WARN Something went wrong");
    } else {
        ns.tprint("INFO pid ", pid);
    }
}

function assertScriptName(ns: NS, scriptName: ScriptArg): asserts scriptName is string | never {
    if (!ns.fileExists(scriptName as string)) {
        ns.tprint(`ERROR Script '${scriptName}' does not exist`)
        ns.exit();
    }
}
