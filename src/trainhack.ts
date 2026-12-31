import { AutocompleteData, NS, ScriptArg } from "@ns";
import { execOnCluster, getCluster } from "./lib/cluster";
import { GROW_SCRIPT } from "./lib/script-paths";
import { singleInstance } from "./lib/magic";
import { scanAll } from "./lib/globalutils";
import { calcExpEndGame } from "./lib/hacking/targeting";

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force", { ignoreArgs: true });
    ns.disableLog("ALL");
    ns.clearLog();
    while (true) {
        const targetName = (ns.args[0] as string) ?? getIdeal(ns);
        const wTime = ns.getWeakenTime(targetName);
        ns.ui.setTailTitle(`Train HackExp - ${targetName} - ${ns.format.time(wTime, true)}`);
        const r = ns.getScriptRam(GROW_SCRIPT);
        const c = getCluster(ns, r);
        const rAvailable = Math.max(0, c.ramAvailable - 0.1 * c.ramMax);
        const t = Math.floor(rAvailable / r);
        if (t > 0) {
            execOnCluster(ns, GROW_SCRIPT, {
                threadOrOptions: t,
                args: [targetName],
                allowPartial: true,
            });
        }

        await ns.sleep(Math.min(wTime, 2_000));
    }
}

function getIdeal(ns: NS): string {
    const player = ns.getPlayer();
    const servers = Array.from(scanAll(ns))
        .map(ns.getServer)
        .sort((a, b) => calcExpEndGame(ns, b, player) - calcExpEndGame(ns, a, player));
    return servers[0].hostname;
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: ScriptArg[]) {
    return data.servers;
}
