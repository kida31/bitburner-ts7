import { NS, ProcessInfo } from "@ns";
import { scanAll } from "./scan";

export type ProcessInfoPlus = ProcessInfo & { hostname: string }


export function psAll(ns: NS): ProcessInfoPlus[] {
    return Array.from(scanAll(ns))
        .flatMap(hostname =>
            ns.ps(hostname)
                .map(p => ({ ...p, hostname })));
}

export function grepPs(ns: NS, grep: string, target: string = "ALL") {
    
}