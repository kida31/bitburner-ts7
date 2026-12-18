import { NS } from "@ns";
import { ProcessInfoExtended } from "./scripts/bg.gps";
import React, { useEffect, useState } from "react";
import { BG_PS } from "./lib/script-paths";
import { singleInstance } from "./lib/magic";
import { TSTable } from "./lib/TSTable";

export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    await singleInstance(ns, "force", { ignoreArgs: true });
    const pid = ns.run(BG_PS, 1, 0, ns.pid);

    ns.atExit(() => {
        // ns.ui.closeTail(ns.pid);
        // ns.kill(pid);
    });

    if (!pid) {
        ns.tprint("ERROR oof");
    }

    const ph = ns.port.getHandle(pid);
    const fetch = async () => ph.peek() as ProcessInfoExtended[];

    ns.printRaw(<DynamicTable refreshInterval={100} fetch={fetch} />);
    // await ns.sleep(1e20);
}

function DynamicTable<T>({
    fetch,
    refreshInterval,
}: {
    fetch: () => Promise<T[]>;
    refreshInterval: number;
}) {
    const [data, setData] = useState<T[]>();
    useEffect(() => {
        const iid = setInterval(async () => {
            const val = await fetch();
            setData(val);
        }, refreshInterval);
        return () => clearInterval(iid);
    }, []);

    return <TSTable data={data ?? []}></TSTable>;
}
