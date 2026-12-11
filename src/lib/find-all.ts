import { NS } from "@ns";

export function FindAllServers(ns: NS): Set<string> {
    const todo: string[] = ["home"];
    const scanned = new Set<string>();
    while (todo.length > 0) {
        const srv = todo.shift()!;
        const neighbours = ns.scan(srv);
        scanned.add(srv)

        neighbours.forEach(s => {
            if (!scanned.has(s)) {
                todo.push(s);
            }
        });
    }

    return scanned;
}


export async function main(ns: NS): Promise<void> {
    const servers = FindAllServers(ns);
    let str = "";
    servers.forEach(server => {
        str += "- " + server + "\n";
    });
    str += `Found ${servers.size} servers.`;
    ns.tprint(str);
}
