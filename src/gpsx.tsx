import { NS } from "@ns";
import { ProcessInfoPlus, psAll } from "./lib/globalutils";
import { singleInstance } from "./lib/magic";
import { type ColumnDefinition } from "./lib/components/TSTable";
import { DynamicTSTable } from "./lib/components/DynamicTSTable";
import { buildProcessTree } from "./lib/globalutils/processTree";
import React, { useMemo, useRef, useState } from "react";
import { FlexTail } from "./lib/components/FlexTail";
import { getCluster } from "./lib/cluster";

const REFRESH_INTERVAL_MS = 1_000;

const SUMMED_KEYS = ["threads", "ram", "income", "expGain"] as const;
type SummedKey = (typeof SUMMED_KEYS)[number];
type ProcessInfoExtended = ReturnType<typeof hydratePs>;
type Summed = Pick<ProcessInfoExtended, SummedKey>;
type ProcessRow = ProcessInfoExtended & {
    subRows?: ProcessRow[];
    ramMax: number;
    self?: Summed;
};

type ViewMode = "host" | "parent";

function hydratePs(ns: NS, pi: ProcessInfoPlus) {
    const rs = ns.getRunningScript(pi.pid);
    if (!rs) {
        throw Error("Hydrating active scripts, did not expect null");
    }

    const income = rs.onlineMoneyMade / rs.onlineRunningTime;
    const expGain = rs.onlineExpGained / rs.onlineRunningTime;

    return {
        ...pi,
        ...rs,
        parent: rs.parent,
        income,
        ram: rs.dynamicRamUsage! * pi.threads,
        expGain,
        runningTime: rs.onlineRunningTime,
    };
}

function ownTotal(
    own: number,
    total: number,
    expanded: boolean,
    format: (value: number) => string,
): string {
    return expanded ? `${format(own)} / ${format(total)}` : format(total);
}

function sumOwn(rows: ProcessRow[], pick: (row: Summed) => number): number {
    return rows.reduce(
        (total, row) => total + pick(row.self ?? row) + sumOwn(row.subRows ?? [], pick),
        0,
    );
}

function processColumns(ns: NS): ColumnDefinition<ProcessRow>[] {
    return [
        { key: "title", label: "Name" },
        {
            key: "pid",
            label: "PID",
            align: "right",
        },
        {
            key: "ram",
            label: "Memory",
            renderHeader: (rows) => {
                const ramMax = rows[0]?.ramMax ?? 0;
                const ramUsed = sumOwn(rows, (row) => row.ram);
                return (
                    <>
                        {ns.format.percent(ramMax > 0 ? ramUsed / ramMax : 0, 0)}
                        <br />
                        Memory
                    </>
                );
            },
            align: "right",
            aggregate: "sum",
            formatter: (_col, value, row, expanded) => {
                const pct = (v: number) =>
                    row.ramMax > 0 ? ns.format.percent(v / row.ramMax, 1) : "-";
                const title =
                    row.self !== undefined
                        ? ownTotal(row.self.ram, value, expanded, (v) => ns.format.ram(v))
                        : ns.format.ram(value);
                return (
                    <span style={{ display: "block" }} title={title}>
                        {row.self !== undefined
                            ? ownTotal(row.self.ram, value, expanded, pct)
                            : pct(value)}
                    </span>
                );
            },
        },
        {
            key: "income",
            label: "Income",
            renderHeader: (rows) => {
                const total = sumOwn(rows, (row) => (Number.isFinite(row.income) ? row.income : 0));
                return (
                    <>
                        {ns.format.money(total)}/s
                        <br />
                        Income
                    </>
                );
            },
            align: "right",
            aggregate: "sum",
            formatter: (_col, value, row, expanded) =>
                row.self
                    ? ownTotal(row.self.income, value, expanded, (v) => ns.format.money(v))
                    : ns.format.money(value),
        },
        {
            key: "expGain",
            label: "Exp/s",
            renderHeader: (rows) => {
                const total = sumOwn(rows, (row) =>
                    Number.isFinite(row.expGain) ? row.expGain : 0,
                );
                return (
                    <>
                        {ns.format.number(total, 1)}/s
                        <br />
                        Exp/s
                    </>
                );
            },
            align: "right",
            aggregate: "sum",
            formatter: (_col, value, row, expanded) =>
                row.self
                    ? ownTotal(row.self.expGain, value, expanded, (v) => ns.format.number(v))
                    : ns.format.number(value),
        },
        {
            key: "runningTime",
            label: "Started",
            align: "right",
            initiallyHidden: true,
            formatter: (_col, value) => {
                const nowMs = performance.now();
                const timeText = ns.format.time(value * 1000);
                if (value * 1000 <= nowMs) {
                    return timeText;
                } else {
                    const title = ns.format.time(nowMs) + " since start.";
                    return (
                        <span style={{ display: "block" }} title={title}>
                            {timeText}*
                        </span>
                    );
                }
            },
        },
        { key: "hostname", label: "Host", initiallyHidden: true },
        { key: "filename", label: "Script", initiallyHidden: true },
        {
            key: "args",
            label: "Args",
            formatter: (_col, value) => value.join(" "),
            initiallyHidden: true,
        },
        {
            key: "threads",
            label: "Threads",
            align: "right",
            aggregate: "sum",
            formatter: (_col, value, row, expanded) =>
                row.self
                    ? ownTotal(row.self.threads, value, expanded, (v) =>
                          ns.format.number(v, 0, undefined, true),
                      )
                    : ns.format.number(value, 0, undefined, true),
            initiallyHidden: true,
        },
    ];
}

function summarizeProcessTree(roots: ProcessRow[]): ProcessRow[] {
    // Whole-subtree totals stay the same when a filter hides child rows.
    function summarize(root: ProcessRow): ProcessRow {
        const children = (root.subRows ?? []).map(summarize);
        if (children.length === 0) return root;
        const rows = [root, ...children];
        const total = (key: SummedKey) => rows.reduce((sum, row) => sum + row[key], 0);
        const self = Object.fromEntries(SUMMED_KEYS.map((key) => [key, root[key]])) as Summed;
        const totals = Object.fromEntries(SUMMED_KEYS.map((key) => [key, total(key)])) as Summed;
        return { ...root, subRows: children, self, ...totals };
    }
    return roots.map(summarize);
}

function Gpsx({ ns }: { ns: NS }) {
    const [view, setView] = useState<ViewMode>("parent");
    const columns = useMemo(() => processColumns(ns), [ns]);
    const getRowId = useMemo(() => (row: ProcessRow) => String(row.pid), []);
    const getSubRows = useMemo(() => (row: ProcessRow) => row.subRows, []);
    const parentHistory = useRef(new Map<number, number>());
    const fetchData = useMemo(
        () => async () => {
            const cluster = getCluster(ns);
            const rows: ProcessRow[] = psAll(ns).map((pi) => ({
                ...hydratePs(ns, pi),
                ramMax: cluster.ramMax,
            }));
            // Build in both views so exited-parent history survives view switches.
            const tree = buildProcessTree(rows, parentHistory.current);
            return view === "parent" ? summarizeProcessTree(tree) : rows;
        },
        [ns, view],
    );

    return (
        <>
            <div style={{ marginBottom: "0.25em" }}>
                <label>
                    View:{" "}
                    <select
                        value={view}
                        onChange={(event) => setView(event.target.value as ViewMode)}
                    >
                        <option value="host">Hosts</option>
                        <option value="parent">Process tree</option>
                    </select>
                </label>
            </div>
            <DynamicTSTable
                key={view}
                data={fetchData}
                columns={columns}
                groupby={view === "host" ? "hostname" : undefined}
                getRowId={getRowId}
                getSubRows={view === "parent" ? getSubRows : undefined}
                refreshInterval={REFRESH_INTERVAL_MS}
                headerVerticalAlign="bottom"
                defaultSorting={[{ id: "ram", desc: true }]}
                rowActions={(row) => (
                    <>
                        <TailButton ns={ns} pid={row.pid} />
                        <KillButton ns={ns} pInfo={row} subtree={view === "parent"} />
                    </>
                )}
            />
        </>
    );
}

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    await singleInstance(ns, "force", { ignoreArgs: true, verbose: true });
    ns.clearLog();
    ns.ui.openTail();
    ns.atExit(() => ns.ui.closeTail(ns.pid));

    ns.ui.setTailTitle("gpsx - Process Overview");
    const fontSize = Math.ceil(ns.ui.getStyles().fontSize * 0.8);
    ns.printRaw(
        <FlexTail ns={ns}>
            <div style={{ fontSize, lineHeight: 1.2 }}>
                <Gpsx ns={ns} />
            </div>
        </FlexTail>,
    );

    await ns.asleep(1e10);
}

function TailButton({ ns, pid }: { ns: NS; pid: number }) {
    return <button onClick={() => ns.ui.openTail(pid)}>TAIL</button>;
}

function subtreePids(row: ProcessRow): number[] {
    return [row.pid, ...(row.subRows ?? []).flatMap(subtreePids)];
}

function KillButton({ ns, pInfo, subtree }: { ns: NS; pInfo: ProcessRow; subtree: boolean }) {
    const TOOLTIP = subtree
        ? "SHIFT: skip prompt. CTRL+SHIFT: kill process and all descendants (asks first)."
        : "Hold SHIFT to skip prompt.";
    type T = React.MouseEventHandler<HTMLButtonElement> | undefined;
    const onClick: T = async (event) => {
        if (subtree && event.ctrlKey && event.shiftKey) {
            const pids = subtreePids(pInfo);
            const descendants = pids.length - 1;
            const target = `${pInfo.filename} (PID ${pInfo.pid}) on ${pInfo.hostname}`;
            const userConfirmed = await ns.prompt(
                descendants > 0
                    ? `Kill ${target} and all ${descendants} descendant process${
                          descendants === 1 ? "" : "es"
                      }?`
                    : `Kill ${target}?`,
                { type: "boolean" },
            );
            if (userConfirmed) {
                pids.reverse().forEach((pid) => ns.kill(pid));
            }
            return;
        }

        if (event.shiftKey) {
            ns.kill(pInfo.pid);
            return;
        }

        const userConfirmed = await ns.prompt(
            `Kill ${pInfo.filename} (PID ${pInfo.pid}) on ${pInfo.hostname}?`,
            {
                type: "boolean",
            },
        );

        if (userConfirmed) {
            ns.kill(pInfo.pid);
        }
    };
    return (
        <button onClick={onClick} title={TOOLTIP}>
            {" "}
            KILL{" "}
        </button>
    );
}
