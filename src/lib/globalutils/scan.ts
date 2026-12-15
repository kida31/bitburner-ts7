import { NS } from "@ns";

/**
 * Returns all reachable servers, starting from home.
 * @param ns 
 * @returns A set of all reachable servers (includes home)
 */
export function scanAll(ns: NS, start: string = "home"): Set<string> {
    const todo: string[] = [start];
    const scanned = new Set<string>();
    while (todo.length > 0) {
        const srv = todo.shift()!;
        const neighbours = ns.scan(srv);
        scanned.add(srv);

        neighbours.forEach(s => {
            if (!scanned.has(s)) {
                todo.push(s);
            }
        });
    }

    return scanned;
}