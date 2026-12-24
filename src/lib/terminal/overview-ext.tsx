import { NS } from "@ns";
import { loadNamespace } from "../portstorage";

export type OverviewExtraData = {
    label?: string;
    priority?: number;
    color?: React.CSSProperties["color"];
    rows: [string, string][];
};

export const OverviewExtra = loadNamespace("overview");

export function updateOverviewHud(ns: NS) {
    const rows = getRows(ns);
    setHudHook(rows);
}

function getRows(ns: NS): HUDRow[] {
    const data = OverviewExtra.all(ns) as Record<string, OverviewExtraData>;
    const blocks = Object.values(data).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    const rows: HUDRow[] = [];

    const maxLenLabel = Math.max(...blocks.flatMap((b) => b.rows).map((r) => r[0].length));
    const maxLenValue = Math.max(...blocks.flatMap((b) => b.rows).map((r) => r[1].length));
    const LABEL_PAD_RIGHT = 4;
    const labelPadRight = (label: string) => label + ".".repeat(maxLenLabel - label.length + LABEL_PAD_RIGHT);
    const valuePadRight = (label: string) => label + ".".repeat(maxLenValue - label.length);

    for (const b of blocks) {
        if (rows.length !== 0) rows.push({ label: "\n  " });
        if (b.label !== undefined) {
            rows.push({ label: labelPadRight(`${b.label} `), labelColor: b.color, value: valuePadRight("") });
        }

        for (const row of b.rows) {
            let [label, value] = row;
            if (b.label) label = "> " + label;
            rows.push({ label, value, labelColor: b.color, valueColor: b.color });
        }
    }

    return rows;
}

type HUDRow = {
    label: string;
    value?: string;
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
        value.innerText = row.value ?? "\n";
        if (row.valueColor) {
            value.style.color = row.valueColor;
            // value.style.fontWeight = "bold";
        }

        lhs.appendChild(label);
        rhs.appendChild(value);
    });
}
