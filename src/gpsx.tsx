import { NS } from "@ns";
import { ProcessInfoExtended } from "./scripts/bg.gps";
import React, { useEffect, useState } from "react";
import { BG_PS } from "./lib/script-paths";
import { singleInstance } from "./lib/magic";
import { TSTable, type ColumnDefinition } from "./lib/TSTable";

function processColumns(ns: NS): ColumnDefinition<ProcessInfoExtended>[] {
    return [
        { key: "hostname", label: "Host" },
        { key: "filename", label: "Script" },
        {
            key: "pid",
            label: "PID",
            align: "right",
            formatter: (_col, value) => ns.format.number(value, 0, undefined, true),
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

    const pid = ns.run(BG_PS, 1, 0, ns.pid);
    ns.atExit(() => {
        ns.ui.closeTail(ns.pid);
        ns.kill(pid);
    });

    if (!pid) {
        ns.tprint("ERROR oof");
    }

    const ph = ns.port.getHandle(pid);
    const fetch = async () => ph.peek() as ProcessInfoExtended[];

    ns.ui.setTailTitle("pid=" + ns.pid);
    ns.printRaw(<DynamicTable ns={ns} refreshInterval={500} fetch={fetch} />);

    await ns.asleep(1e10);
}

function DynamicTable({
    ns,
    fetch,
    refreshInterval,
    columns: initColumns = [],
}: {
    ns: NS;
    fetch: () => Promise<ProcessInfoExtended[]>;
    refreshInterval: number;
    columns?: ColumnDefinition<ProcessInfoExtended>[];
}) {
    const [data, setData] = useState<ProcessInfoExtended[]>();
    const [columns, setColumns] = useState<ColumnDefinition<ProcessInfoExtended>[]>(initColumns);

    useEffect(() => {
        async function foo() {
            ns.print("INFO pid=" + ns.pid);
            setColumns(processColumns(ns));
        }
        foo();

        const iid = setInterval(async () => {
            const val = await fetch();
            setData(val);
        }, refreshInterval);
        return () => clearInterval(iid);
    }, []);

    return <TSTable data={data ?? []} columns={columns} groupBy="hostname" enableFiltering />;
}
