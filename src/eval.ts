import { NS } from "@ns";
import { evalCode } from "./lib/evalcode";

export async function main(ns: NS): Promise<void> {
    const code = ns.args[0] as string;
    const res = await evalCode(ns, code);
    ns.tprint("SUCCESS ", res)
}
