import { NS } from "@ns";
import { ProcessInfoPlus, psAll } from "./lib/globalutils";
import { singleInstance } from "./lib/magic";
import { type ColumnDefinition } from "./lib/components/TSTable";
import { DynamicTSTable } from "./lib/components/DynamicTSTable";
import React from "react";
import { FlexTail } from "./lib/components/FlexTail";

type ProcessInfoExtended = ReturnType<typeof hydratePs>;

function hydratePs(ns: NS, pi: ProcessInfoPlus) {
    return {
        ...pi,
        income: ns.getScriptIncome(pi.filename, pi.hostname, ...pi.args),
        ram: ns.getScriptRam(pi.filename, pi.hostname) * pi.threads,
        expGain: ns.getScriptExpGain(pi.filename, pi.hostname, ...pi.args),
    };
}

function processColumns(ns: NS): ColumnDefinition<ProcessInfoExtended>[] {
    return [
        { key: "hostname", label: "Host" },
        { key: "filename", label: "Script" },
        {
            key: "pid",
            label: "PID",
            align: "right",
        },
        {
            key: "args",
            label: "Args",
            formatter: (_col, value) => value.join(" "),
        },
        {
            key: "threads",
            label: "Threads",
            align: "right",
            aggregate: "sum",
            formatter: (_col, value) => ns.format.number(value, 0, undefined, true),
        },
        {
            key: "ram",
            label: "RAM",
            align: "right",
            aggregate: "sum",
            formatter: (_col, value) => ns.format.ram(value),
        },
        {
            key: "income",
            label: "Income",
            align: "right",
            aggregate: "sum",
            formatter: (_col, value) => ns.format.money(value),
        },
        {
            key: "expGain",
            label: "Exp/s",
            align: "right",
            formatter: (_col, value) => ns.format.number(value),
        },
    ];
}

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    await singleInstance(ns, "force", { ignoreArgs: true, verbose: true });
    ns.clearLog();
    ns.ui.openTail();
    ns.atExit(() => ns.ui.closeTail(ns.pid));

    const fetchProcesses = async () => psAll(ns).map(pi => hydratePs(ns, pi));

    ns.ui.setTailTitle("pid=" + ns.pid);
    const fontSize = Math.ceil(ns.ui.getStyles().fontSize * 0.8);
    ns.printRaw(
        <FlexTail ns={ns}>
            <div style={{ fontSize, lineHeight: 1.2 }}>
                <DynamicTSTable
                    data={fetchProcesses}
                    columns={processColumns(ns)}
                    groupby={"hostname"}
                    refreshInterval={500}
                    rowActions={(row) => (
                        <>
                            <TailButton ns={ns} pid={row.pid} />
                            <KillButton ns={ns} pInfo={row} />
                        </>
                    )}
                />
            </div>
        </FlexTail>,
    );

    await ns.asleep(1e10);
}

function TailButton({ ns, pid }: { ns: NS; pid: number }) {
    return <button onClick={() => ns.ui.openTail(pid)}>TAIL</button>;
}

function KillButton({
    ns,
    pInfo,
}: {
    ns: NS;
    pInfo: { filename: string; pid: number; hostname: string };
}) {
    const TOOLTIP = "Hold SHIFT to skip prompt.";
    type T = React.MouseEventHandler<HTMLButtonElement> | undefined;
    const onClick: T = async (event) => {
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
