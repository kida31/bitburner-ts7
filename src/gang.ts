import { AutocompleteData, GangTaskName, NS } from "@ns";
import { createCLI } from "./lib/terminal/cli";
import { assignTaskAll, buyStuffForGang } from "./lib/gang/combat";
import { testAscension } from "./lib/gang/combat";
import { recruitAll, renameAll } from "./lib/gang/general";
import { info } from "./lib/gang/info";
import { singleInstance } from "./lib/magic";
import { getBestTaskFor, Goal, TASK_GOALS } from "./lib/gang/calculations";
import { manageMembersMain } from "./lib/gang/members";

export const CHEESE_ENV_KEYS = "env.js_keys" as const as keyof typeof globalThis;

const cli = createCLI({
    name: "env",
    commands: {
        buy: {
            start: async (ns, _, flags) => {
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
            start: async (ns, _, flags) => {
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
            async start(ns, args, flags) {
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
            async start(ns) {
                ns.ui.openTail();
                ns.print("INFO Testing for ascension candidates");
                const members = await testAscension(ns);
                members.forEach((m) => ns.gang.setMemberTask(m, "Train Combat"));
                ns.print("INFO Complete.");
                await waitAndClose(ns, 2000);
            },
        },
        rename: {
            async start(ns) {
                renameAll(ns);
            },
        },

        info: {
            async start(ns) {
                ns.ui.openTail();
                await info(ns);
            },
        },
        auto: {
            async start(ns) {
                await singleInstance(ns, "force");
                ns.ui.openTail();
                ns.disableLog("ALL");
                ns.clearLog();
                const msSinceAug = () => Date.now() - ns.getResetInfo().lastAugReset;

                const title = () =>
                    `Gang Manager ${new Date().toLocaleTimeString()} ${ns.format.time(msSinceAug())} ago`;
                while (true) {
                    ns.ui.setTailTitle(title());
                    ns.print("\n------\n\n");
                    const assignments = await manageMembersMain(ns);
                    const assignmentSummary = Object.entries(inverseIndexAssignments(assignments))
                        .map(([ct, mems]) => `${ct}:${mems.length}`)
                        .join(" | ");
                    ns.print("INFO ", assignmentSummary);
                    await ns.sleep(1_000); // One cycle
                }
            },
        },
    },
});

function inverseIndexAssignments(assgn: Awaited<ReturnType<typeof manageMembersMain>>) {
    type T = (typeof assgn)[string];
    const membersOfCyc = (c: T) => Object.keys(assgn).filter((m) => assgn[m] === c);
    const res: Partial<Record<T, string[]>> = {};
    Array.from(new Set(Object.values(assgn))).map((cyc) => (res[cyc] = membersOfCyc(cyc)));
    return res;
}

async function waitAndClose(ns: NS, ms: number) {
    await ns.sleep(ms);
    ns.ui.closeTail();
}

export async function main(ns: NS) {
    ns.ramOverride(ns.ramOverride() - 1); // cli.run causes +1GB mistakenly
    ns.disableLog("ALL");
    await cli.start(ns);
}

/**
 * @param {AutocompleteData} data - context about the game, useful for autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: []) {
    return cli.autocomplete(data, args);
}
