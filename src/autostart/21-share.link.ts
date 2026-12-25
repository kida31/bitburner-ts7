import { NS } from "@ns";

const TARGET = "share.js";
export async function main(ns: NS): Promise<void> {
    ns.run(TARGET);
}
