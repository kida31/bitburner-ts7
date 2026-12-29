import { AutocompleteData, NS, ScriptArg } from "@ns";

/** Creates alias for scripts in root directory which have no alias yet*/
export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    ns.clearLog();
    ns.ui.openTail();

    const scripts = getScriptsAtRoot(ns);
    const existingAliases = new Set(ns.ui.getAllAliases().keys());

    for (const fileName of scripts.filter((s) => !s.startsWith("."))) {
        const cmdName = fileName.replace(".js", "");
        if (existingAliases.has(cmdName)) {
            ns.print(`'${cmdName}' already exists.`);
            continue;
        }
        const sub = `run ${fileName}`;
        ns.print(`INFO > alias ${cmdName}="${sub}"`);
        ns.ui.alias(cmdName, sub);
        ns.print(`SUCCESS ${cmdName}="${sub}"`);
    }

    await ns.sleep(2000);
    ns.ui.closeTail();
}

function getScriptsAtRoot(ns: NS) {
    return ns.ls().filter((str) => !str.includes("/") && str.endsWith(".js"));
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: ScriptArg[]) {
    return [];
}
