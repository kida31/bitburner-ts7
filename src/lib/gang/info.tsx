import { NS } from "@ns";
import { TSTable } from "../components/TSTable";
import React from "react";
import { calcGains } from "./calculations";

export async function info(ns: NS) {
    ns.print("Foo");
    const gangs = ns.gang.getAllGangInformation();
    Object.entries(gangs).forEach(([gname, data]) => {
        ns.tprint("INFO ", gname, " power=", data.power, " ", JSON.stringify(data));

    });
    const members = ns.gang.getMemberNames().map((m) => ns.gang.getMemberInformation(m));
    const gang = ns.gang.getGangInformation();
    const tasks = ns.gang.getTaskNames().map((t) => ns.gang.getTaskStats(t));

    const data = tasks.map((t) => ({ name: t.name, ...calcGains(ns, gang, members[0], t) }));
    // data.forEach((t) => delete (t as Partial<typeof t>).desc);
    ns.printRaw(<TSTable data={data} />);
    ns.print("EndFoo");
    ns.tprint(gang.wantedPenalty);
}
