export type ProcessTreeNode<T> = T & { subRows?: ProcessTreeNode<T>[] };

export function buildProcessTree<T extends { pid: number; parent: number }>(
    rows: readonly T[],
    parentHistory: Map<number, number> = new Map(),
): ProcessTreeNode<T>[] {
    const nodes = new Map<number, ProcessTreeNode<T>>();
    for (const row of rows) {
        if (!nodes.has(row.pid)) nodes.set(row.pid, { ...row } as ProcessTreeNode<T>);
    }

    // Live parents overwrite history; dead links remain while a running descendant needs them.
    for (const node of nodes.values()) parentHistory.set(node.pid, node.parent);

    const parents = new Map(parentHistory);
    // Break parent loops so every process still appears once in the tree.
    for (const node of nodes.values()) {
        const seen = new Set<number>();
        let current: number | undefined = node.pid;
        while (current !== undefined && current !== 0) {
            if (seen.has(current)) {
                parents.delete(current);
                break;
            }
            seen.add(current);
            current = parents.get(current);
        }
    }

    const roots: ProcessTreeNode<T>[] = [];
    const visited = new Set<number>();
    for (const node of nodes.values()) {
        const seen = new Set<number>([node.pid]);
        let current = parents.get(node.pid);
        let effectiveParent: number | undefined;
        while (current !== undefined && current !== 0 && !seen.has(current)) {
            seen.add(current);
            visited.add(current);
            if (nodes.has(current)) effectiveParent = current;
            current = parents.get(current);
        }
        const parent = effectiveParent === undefined ? undefined : nodes.get(effectiveParent);
        if (parent) {
            (parent.subRows ??= []).push(node);
        } else {
            roots.push(node);
        }
    }

    parentHistory.clear();
    for (const [pid, parent] of parents) {
        if (nodes.has(pid) || visited.has(pid)) parentHistory.set(pid, parent);
    }
    return roots;
}
