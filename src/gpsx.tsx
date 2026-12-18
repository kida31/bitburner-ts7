import { NS } from "@ns";
import { ProcessInfoExtended } from "./scripts/bg.gps";
import { BG_PS } from "./lib/script-paths";
import { singleInstance } from "./lib/magic";
import { type ColumnDefinition } from "./lib/TSTable";
import { DynamicTSTable } from "./lib/DynamicTSTable";
import React from "react";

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

    const pid = ns.run(BG_PS);
    ns.atExit(() => {
        // Cleanup child and own window
        ns.kill(pid);
        ns.ui.closeTail(ns.pid);
    });

    if (!pid) {
        ns.tprint("ERROR Could not start background script. Maybe check your RAM");
        ns.exit();
    }

    const ph = ns.port.getHandle(pid);
    const fetch = async () => ph.peek() as ProcessInfoExtended[];

    ns.ui.setTailTitle("pid=" + ns.pid);

    ns.printRaw(
        <DynamicTSTable
            data={fetch}
            columns={processColumns(ns)}
            groupby={"hostname"}
            refreshInterval={500}
        />,
    );

    await ns.asleep(1e10);
}
