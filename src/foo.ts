import { NS } from "@ns";
import { asTable } from "./lib/terminal/pretty";
import { psAll } from "./lib/globalutils";
import { getCluster } from "./lib/cluster";

// test file for misc function calls
export async function main(ns: NS): Promise<void> {
    ns.tprint("Hello World");
    const users = [
        { name: "Alice", age: 25, salary: 4500.5 },
        { name: "Bob", age: 30, salary: 5200.75 },
        { name: "Charlie", age: 28, salary: 6100 }
    ];

    ns.tprint("\n", asTable(getCluster(ns).servers));
}
