import { NS } from "@ns";


export function connectTo(ns: NS, hostname: string): boolean {
    const path = findPathTo(ns, hostname, ns.singularity.getCurrentServer());
    if (!path) return false;
    // Could try connecting to closest backdoor first, but theres no benefit.
    return path.slice(1).every(server => ns.singularity.connect(server));
}

export function findPathTo(
    ns: NS,
    destination: string,
    from: string = "home"
): Result["path"] | undefined {
    return FindPaths(ns, from).find(
        result => result.destination === destination
    )?.path;
}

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

export type Result = {
    destination: string;
    path: string[];
};

