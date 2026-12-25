import { NS } from "@ns";

const TARGET = "gfree.js";
export async function main(ns: NS): Promise<void> {
    ns.run(TARGET, 1, 0, "--hold");
}
