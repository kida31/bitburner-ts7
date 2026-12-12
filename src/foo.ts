import { NS } from "@ns";
import { main as runHwgw } from "./hwgw";

// test file for misc function calls
export async function main(ns: NS): Promise<void> {
    ns.print("Hello World");
    const INTERVAL_MS = 800;
    while(true) {
        ns.print("Starting hwgw.")
        await runHwgw(ns);
        await ns.sleep(INTERVAL_MS);
    }
}
