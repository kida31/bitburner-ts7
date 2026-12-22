import { AutocompleteData, GangTaskName, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { testAscension, assignTaskAll, buyStuffForGang } from "./lib/gang/combat";
import { recruitAll, renameAll } from "./lib/gang/general";
import { info } from "./lib/gang/info";
import { singleInstance } from "./lib/magic";
import { calcGains } from "./lib/gang/calculations";

export const CHEESE_ENV_KEYS = "env.js_keys" as const as keyof typeof globalThis;

type Goal = keyof ReturnType<typeof calcGains> | "train";
const TASK_GOALS: Goal[] = ["money", "reputation", "respect", "train"] as const;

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
                    await singleInstance(ns, "force");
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
                    await singleInstance(ns, "force");
                }
                await waitAndClose(ns, 2000);
            },
            options: [["b", false]],
        },
        assign: {
            async run(ns, args, flags) {
                ns.ui.openTail();
                const goalOrTask = args[0] as unknown;
                const taskName = (() => {
                    if (TASK_GOALS.includes(goalOrTask as Goal)) {
                        const t = getBestTaskFor(ns, goalOrTask as Goal);
                        ns.tprint("Auto-picked task:", t);
                        return t;
                    } else {
                        return goalOrTask as GangTaskName;
                    }
                })();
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
                    ...TASK_GOALS,
                    ...Object.values(data.enums.GangTaskName).map((n) => `"${n}"`),
                ];
            },
        },
        "test-asc": {
            async run(ns) {
                ns.ui.openTail();
                ns.print("INFO Testing for ascension candidates");
                const members = await testAscension(ns);
                members.forEach((m) => ns.gang.setMemberTask(m, "Train Combat"));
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

function getBestTaskFor(ns: NS, gain: Goal): GangTaskName {
    if (gain === "train") {
        return "Train Combat";
    }

    const members = ns.gang.getMemberNames().map((m) => ns.gang.getMemberInformation(m));
    const gang = ns.gang.getGangInformation();
    const tasks = ns.gang.getTaskNames().map((t) => ns.gang.getTaskStats(t));

    const data = tasks.map((t) => ({
        name: t.name as GangTaskName,
        ...calcGains(ns, gang, members[0], t),
    }));
    return data.sort((a, b) => b[gain] - a[gain])[0].name;
}
