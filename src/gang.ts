import { AutocompleteData, GangTaskName, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { testAscension, assignTaskAll, buyStuffForGang } from "./lib/gang/combat";
import { recruitAll, renameAll } from "./lib/gang/general";
import { info } from "./lib/gang/info";

export const CHEESE_ENV_KEYS = "env.js_keys" as const as keyof typeof globalThis;

const TASK_ALIASES: { [key: string]: GangTaskName } = {
    reputation: "Terrorism",
    money: "Traffick Illegal Arms",
    respect: "Terrorism",
    train: "Train Combat",
};

const cli = createCLI({
    name: "env",
    commands: {
        buy: {
            run: async (ns, _, flags) => {
                const { b } = flags;
                ns.ui.openTail();
                while (true) {
                    buyStuffForGang(ns);
                    await ns.sleep(5000);
                    if (!b) {
                        break;
                    }
                }
                await waitAndClose(ns, 2000);
            },
            options: [["b", false]],
        },
        recruit: {
            run: async (ns, _, flags) => {
                const { b } = flags;
                ns.ui.openTail();
                while (true) {
                    recruitAll(ns);
                    await ns.sleep(5000);
                    if (!b) {
                        break;
                    }
                }
                await waitAndClose(ns, 2000);
            },
            options: [["b", false]],
        },
        assign: {
            async run(ns, args, flags) {
                ns.ui.openTail();
                const taskName: GangTaskName =
                    TASK_ALIASES[args[0] as keyof typeof TASK_ALIASES] ?? (args[0] as GangTaskName);

                // ns.tprint(taskName);
                assignTaskAll(ns, taskName);
                await waitAndClose(ns, 2000);
            },
            options: [
                ["a", false],
                ["all", false],
                ["b", false],
            ],
            autocomplete(data, args) {
                return [
                    ...Object.values(data.enums.GangTaskName).map((n) => `"${n}"`),
                    ...Object.keys(TASK_ALIASES),
                ];
            },
        },
        "test-asc": {
            async run(ns) {
                ns.ui.openTail();
                ns.print("INFO Testing for ascension candidates");
                await testAscension(ns);
                ns.print("INFO Complete.");
                await waitAndClose(ns, 2000);
            },
        },
        rename: {
            async run(ns) {
                renameAll(ns);
            },
        },

        info: {
            async run(ns) {
                ns.ui.openTail();
                await info(ns);
            },
        },
    },
});

async function waitAndClose(ns: NS, ms: number) {
    await ns.sleep(ms);
    ns.ui.closeTail();
}

export async function main(ns: NS) {
    ns.ramOverride(ns.ramOverride() - 1); // cli.run causes +1GB mistakenly
    ns.disableLog("ALL");
    await cli.run(ns);
}

/**
 * @param {AutocompleteData} data - context about the game, useful for autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return cli.autocomplete(data, args);
}
