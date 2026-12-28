import { NS } from "@ns";
import { assertTrue } from "../assertions";
import { buildProcessTree, type ProcessTreeNode } from "./processTree";

function flatten(
    rows: ProcessTreeNode<{ pid: number; parent: number }>[],
): ProcessTreeNode<{ pid: number; parent: number }>[] {
    return rows.flatMap((row) => [row, ...flatten(row.subRows ?? [])]);
}

export async function main(ns: NS): Promise<void> {
    const hierarchy = buildProcessTree([
        { pid: 1, parent: 0 },
        { pid: 2, parent: 1 },
        { pid: 3, parent: 2 },
        { pid: 4, parent: 1 },
    ]);
    assertTrue(hierarchy.length === 1 && hierarchy[0].pid === 1, "Top-level process is the root.");
    assertTrue(
        hierarchy[0].subRows?.map((row) => row.pid).join(",") === "2,3,4",
        "Descendants flatten under their highest living ancestor.",
    );
    assertTrue(!hierarchy[0].subRows?.[0].subRows, "Descendants are not nested below the root.");
    assertTrue(flatten(hierarchy).length === 4, "Every process appears once.");

    const orphan = buildProcessTree([
        { pid: 1, parent: 0 },
        { pid: 2, parent: 99 },
    ]);
    assertTrue(orphan.length === 2, "Missing parent becomes a root.");

    const loop = buildProcessTree([
        { pid: 1, parent: 2 },
        { pid: 2, parent: 1 },
    ]);
    assertTrue(loop.length === 1, "A parent loop leaves one root.");
    assertTrue(flatten(loop).length === 2, "A parent loop loses no process.");

    const self = buildProcessTree([{ pid: 1, parent: 1 }]);
    assertTrue(self.length === 1 && !self[0].subRows, "Self-parent becomes a root.");

    const history = new Map<number, number>();
    buildProcessTree(
        [
            { pid: 1, parent: 0 },
            { pid: 2, parent: 1 },
            { pid: 3, parent: 2 },
            { pid: 4, parent: 1 },
            { pid: 5, parent: 3 },
        ],
        history,
    );

    const afterRootExit = buildProcessTree(
        [
            { pid: 2, parent: 1 },
            { pid: 3, parent: 2 },
            { pid: 4, parent: 1 },
            { pid: 5, parent: 3 },
        ],
        history,
    );
    assertTrue(
        afterRootExit.map((row) => row.pid).join(",") === "2,4",
        "Exited root promotes its highest living descendants.",
    );
    assertTrue(
        afterRootExit
            .find((row) => row.pid === 2)
            ?.subRows?.map((row) => row.pid)
            .join(",") === "3,5",
        "Living descendants reparent to the next living ancestor.",
    );

    const afterWorkerExit = buildProcessTree(
        [
            { pid: 2, parent: 1 },
            { pid: 4, parent: 1 },
            { pid: 5, parent: 3 },
        ],
        history,
    );
    assertTrue(
        afterWorkerExit
            .find((row) => row.pid === 2)
            ?.subRows?.map((row) => row.pid)
            .join(",") === "5",
        "Exited intermediate parents remain traceable through history.",
    );

    const stale = new Map<number, number>([[99, 50]]);
    buildProcessTree([{ pid: 1, parent: 0 }], stale);
    assertTrue(!stale.has(99), "Unrelated exited parents are pruned from history.");

    ns.tprint("SUCCESS processTree checks passed");
}
