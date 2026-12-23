import { NS } from "@ns";

class AssertionError extends Error {}

export function assertTrue(b: boolean, msg: string) {
    if (!b) {
        throw new AssertionError(msg);
    }
}

export function nsAssertTrue(ns: NS, b: boolean, msg: string) {
    if (!b) {
        ns.tprint(`ERROR ${msg}`);
        ns.exit();
    }
}
