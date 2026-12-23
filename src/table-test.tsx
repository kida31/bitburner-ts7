import { NS } from "@ns";
import React from "@react";
import {
    filterText,
    matchesFilter,
    resolveColumns,
    TSTable,
    type ColumnDefinition,
} from "./lib/components/TSTable";

interface Row {
    id: number;
    title: string;
    active: boolean;
    score: number;
}

const columns: ColumnDefinition<Row>[] = [
    { key: "id", label: "ID" },
    {
        key: "title",
        label: "Title",
        align: "center",
        formatter: (_col, value) => String(value).toUpperCase(),
    },
    {
        key: "active",
        label: "Active",
        align: "right",
        formatter: (_col, value) => (value === true ? "Yes" : "No"),
    },
    { key: "score", label: "Score", align: "right", aggregate: "sum" },
];

const rows: Row[] = [
    { id: 0, title: "Example", active: true, score: 10 },
    { id: 1, title: "Demo", active: false, score: 40 },
    { id: 2, title: "Zebra", active: true, score: 20 },
    { id: 3, title: "Alpha", active: false, score: 30 },
];

function checkColumns() {
    const keys = (cols: { key: PropertyKey }[]) =>
        cols.map((col) => String(col.key)).join(",");
    const all = resolveColumns(rows, undefined);
    if (keys(all) !== "id,title,active,score") throw new Error("columns: all");
    const explicit = resolveColumns(rows, ["id", { key: "id", label: "ID" }, "title"]);
    if (keys(explicit) !== "id,title") throw new Error("columns: explicit");
    const unlabeled = resolveColumns(rows, [{ key: "title" }]);
    if (unlabeled[0]?.label !== "title") throw new Error("columns: label");
    const aggregated = resolveColumns(rows, [{ key: "score", aggregate: "sum" }]);
    if (aggregated[0]?.aggregate !== "sum") throw new Error("columns: aggregate");
    if (!matchesFilter(filterText(true), "true")) throw new Error("filter: raw boolean");
    if (matchesFilter("Yes", "true") || matchesFilter("1.23k", "1234")) {
        throw new Error("filter: must not match formatted text");
    }
    if (filterText(1234) !== "1234" || filterText(undefined) !== "") {
        throw new Error("filter: filterText");
    }
}

export async function main(ns: NS) {
    ns.disableLog("ALL");
    ns.clearLog();
    checkColumns();
    ns.printRaw(
        <TSTable
            data={rows}
            columns={columns}
            groupBy="active"
            enableFiltering
            columnVisibility={{ id: false }}
            pageSize={1}
            rowActions={(row) => (
                <button onClick={() => ns.tprint("Clicked row ", row.id)}>Log {row.id}</button>
            )}
        />,
    );
    while (true) {
        await ns.sleep(1_000);
    }
}
