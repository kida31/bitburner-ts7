import { useState, useEffect, type ReactNode } from "react";
import { ColumnDefinition, TSTable } from "./TSTable";
import React from "react";
import type { SortingState } from "@tanstack/react-table";

// Callers: keep `data` and `columns` identity stable (module const or memoized),
// otherwise the effect refetches on every parent render.
export function DynamicTSTable<T>({
    data: fetchData,
    refreshInterval,
    columns: columnsOrFetch,
    groupby,
    rowActions,
    getRowId,
    getSubRows,
    headerVerticalAlign,
    defaultSorting,
}: {
    data: () => Promise<T[]>;
    refreshInterval: number;
    columns?: ColumnDefinition<T>[] | (() => Promise<ColumnDefinition<T>[]>);
    groupby?: keyof T;
    rowActions?: (row: T) => ReactNode;
    getRowId?: (row: T, index: number) => string;
    getSubRows?: (row: T) => T[] | undefined;
    headerVerticalAlign?: React.CSSProperties["verticalAlign"];
    defaultSorting?: SortingState;
}) {
    const [data, setData] = useState<T[]>([]);
    const [columns, setColumns] = useState<ColumnDefinition<T>[]>();

    useEffect(() => {
        let cancelled = false;
        let fetching = false;

        async function refresh() {
            if (fetching || cancelled) return;
            fetching = true;
            try {
                const result = await fetchData();
                if (!cancelled) setData(result);
            } catch (error) {
                if (!cancelled) console.error("Failed to fetch table data:", error);
            } finally {
                fetching = false;
            }
        }

        async function initColumns() {
            if (columnsOrFetch === undefined) return;
            try {
                const resolvedColumns = Array.isArray(columnsOrFetch)
                    ? columnsOrFetch
                    : await columnsOrFetch();
                if (!cancelled) setColumns(resolvedColumns);
            } catch (error) {
                if (!cancelled) console.error("Failed to fetch columns:", error);
            }
        }

        initColumns();
        refresh();

        const iid = setInterval(refresh, refreshInterval);
        return () => {
            cancelled = true;
            clearInterval(iid);
        };
    }, [columnsOrFetch, refreshInterval, fetchData]);

    return (
        <TSTable
            data={data}
            columns={columns}
            groupBy={groupby}
            rowActions={rowActions}
            getRowId={getRowId}
            getSubRows={getSubRows}
            headerVerticalAlign={headerVerticalAlign}
            defaultSorting={defaultSorting}
            enableFiltering
        />
    );
}
