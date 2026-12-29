export type ProcessTreeNode<T> = T & { subRows?: ProcessTreeNode<T>[] };


/**
 * Builds a process tree from a flat PID/parent-PID snapshot.
 *
 * Each process is attached to its nearest ancestor still present in `rows`.
 * Missing intermediate ancestors (e.g. terminated between snapshots) are
 * skipped by walking `parentHistory`. A process becomes a root when its
 * ancestry cannot be resolved to a surviving process — typically because
 * `parent === 0`, the chain hits an unknown PID, or the chain forms a cycle.
 *
 * `parentHistory` is updated and pruned in place:
 *  - Entries for PIDs in `rows` are overwritten with their current parent,
 *    so the snapshot always takes precedence over history.
 *  - Entries for PIDs absent from `rows` are retained only if they were
 *    traversed while resolving the ancestry of a live process, i.e. they
 *    are still needed as intermediate links.
 *
 * Cycles in the parent chain are detected and broken so traversal always
 * terminates. Every PID from `rows` appears exactly once in the result;
 * if `rows` contains duplicate PIDs, only the first occurrence is used.
 *
 * @param rows - Current process snapshot. `parent === 0` indicates no parent.
 * @param parentHistory - PID-to-parent-PID map carried across snapshots.
 *                        Mutated in place: updated from `rows`, then pruned
 *                        to entries needed to resolve live ancestry.
 *                        Defaults to a new empty map.
 * @returns Root nodes; descendants are nested recursively via `subRows`.
 */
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
