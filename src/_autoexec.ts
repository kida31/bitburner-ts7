import { NS } from "@ns";

const STARTUP_DIR = "autostart/"
const SCRIPTS = [
    "nukeall.js",
    "startbb.js",
] as const;

export async function main(ns: NS): Promise<void> {
    SCRIPTS.map(s => STARTUP_DIR + s).forEach(s => ns.run(s));
}
