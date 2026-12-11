import { NS } from "@ns";

type Result = {
    destination: string;
    path: string[];
};

export function FindPaths(ns: NS, from: string = "home"): Result[] {
    const todo: Result[] = [
        { destination: from, path: [from] }
    ];

    const visited = new Set<string>([from]);
    const result: Result[] = [];

    while (todo.length > 0) {
        const current = todo.shift()!;
        result.push(current);

        for (const neighbour of ns.scan(current.destination)) {
            if (visited.has(neighbour)) continue;

            visited.add(neighbour);
            todo.push({
                destination: neighbour,
                path: [...current.path, neighbour]
            });
        }
    }

    return result;
}

export function FindPathTo(
    ns: NS,
    destination: string,
    from: string = "home"
): Result["path"] | undefined {
    return FindPaths(ns, from).find(
        result => result.destination === destination
    )?.path;
}

export async function main(ns: NS): Promise<void> {
    const servers = FindPaths(ns, ns.getHostname());

    let str = "";

    for (const { destination, path } of servers) {
        str += `- ${destination} (${path.length - 1} jumps)\n`;
    }

    str += `Found ${servers.length} servers.`;
    ns.tprint(str);
}