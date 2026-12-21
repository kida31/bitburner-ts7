import { NS } from "@ns";
import { loadNamespace } from "../portstorage";

export type OverviewData = {
    priority?: number;
    color?: React.CSSProperties["color"];
    rows: OverviewRow[];
};

export type OverviewRow = {
    label: string;
    value: string;
    color?: React.CSSProperties["color"];
    priority?: number;
} & {
    label: string;
    value: string;
    labelColor?: React.CSSProperties["color"];
    valueColor?: React.CSSProperties["color"];
    priority?: number;
};

export const OverviewExtension = loadNamespace("overview");

export function updateOverviewHud(ns: NS) {
    const rows = getRows(ns);
    setHudHook(rows);
}

function getRows(ns: NS): HUDRow[] {
    const data = OverviewExtension.all(ns) as Record<string, OverviewData>;
    const rows = data
        ? Object.entries(data).flatMap(([key, data]) =>
              data.rows.map((r) => ({ ...r, key, priority: r.priority ?? data.priority ?? 0 })),
          )
        : [];

    const sortedRows = rows.sort((a, b) => {
        if (a.priority == b.priority) {
            return a.key.localeCompare(b.key);
        } else {
            return b.priority - a.priority;
        }
    });

    return sortedRows.map((r) => ({
        ...r,
        colorLabel: r.labelColor ?? r.color,
        valueLabel: r.valueColor ?? r.color,
    }));
}

type HUDRow = {
    label: string;
    value: string;
    labelColor?: React.CSSProperties["color"];
    valueColor?: React.CSSProperties["color"];
};

function setHudHook(rows: HUDRow[]) {
    const doc = globalThis["document"];

    const lhs = doc.getElementById("overview-extra-hook-0")!;
    const rhs = doc.getElementById("overview-extra-hook-1")!;

    lhs.innerHTML = "";
    rhs.innerHTML = "";

    rows.forEach((row) => {
        const label = doc.createElement("div");
        label.innerText = row.label;
        if (row.labelColor) {
            label.style.color = row.labelColor;
            // label.style.fontWeight = "600";
        }

        const value = doc.createElement("div");
        value.innerText = row.value;
        if (row.valueColor) {
            value.style.color = row.valueColor;
            // value.style.fontWeight = "bold";
        }

        lhs.appendChild(label);
        rhs.appendChild(value);
    });
}
