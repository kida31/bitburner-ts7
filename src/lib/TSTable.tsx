import React from "@react";
import {
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
    type ColumnDef,
    type PaginationState,
    type SortingState,
} from "@tanstack/react-table";
import { useEffect, useState } from "react";

type ColumnAlign = "left" | "right" | "center";

export type ColumnDefinition<T> =
    | keyof T
    | {
          [K in keyof T]: {
              key: K;
              label?: string;
              align?: ColumnAlign;
              formatter?: (col: K, value: T[K]) => string;
          };
      }[keyof T];

export type TSTableProps<T> = {
    data: T[];
    columns?: ColumnDefinition<T>[];
};

type ResolvedColumn<T> = {
    key: keyof T;
    label: string;
    align: ColumnAlign;
    formatter?: (col: keyof T, value: unknown) => string;
};

export function resolveColumns<T>(
    data: T[],
    columns: ColumnDefinition<T>[] | undefined,
): ResolvedColumn<T>[] {
    const resolved: ResolvedColumn<T>[] = [];
    const seen = new Set<string>();
    for (const col of columns ?? []) {
        const key = typeof col === "object" ? col.key : col;
        if (seen.has(String(key))) continue;
        seen.add(String(key));
        resolved.push(
            typeof col === "object"
                ? {
                      key,
                      label: col.label ?? String(key),
                      align: col.align ?? "left",
                      formatter: col.formatter as
                          | ((col: keyof T, value: unknown) => string)
                          | undefined,
                  }
                : { key, label: String(key), align: "left" },
        );
    }
    if (columns !== undefined) return resolved;

    for (const row of data) {
        if (row === null || typeof row !== "object") continue;
        for (const key of Object.keys(row)) {
            if (seen.has(key)) continue;
            seen.add(key);
            resolved.push({ key: key as keyof T, label: key, align: "left" });
        }
    }
    return resolved;
}

const PAGE_SIZE_STEPS = [20, 40, 60, 80, 100, 150, 200];
const DEFAULT_PAGE_SIZE = 40;

export function pageSizesFor(rowCount: number): number[] {
    const max = Math.min(200, Math.max(DEFAULT_PAGE_SIZE, rowCount));
    return PAGE_SIZE_STEPS.filter((size) => size <= max);
}

export function TSTable<T>({ data, columns }: TSTableProps<T>) {
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [pagination, setPagination] = React.useState<PaginationState>({
        pageIndex: 0,
        pageSize: DEFAULT_PAGE_SIZE,
    });
    const pageSizes = pageSizesFor(Math.max(data.length, pagination.pageSize));

    useEffect(() => {
        setPagination((p) => {
            const pageCount = Math.max(1, Math.ceil(data.length / p.pageSize));
            return p.pageIndex < pageCount ? p : { ...p, pageIndex: pageCount - 1 };
        });
    }, [data.length]);
    const { tableColumns, alignById } = React.useMemo(() => {
        const resolved = resolveColumns(data, columns);
        const defs: ColumnDef<T>[] = resolved.map((col) => ({
            id: String(col.key),
            accessorFn: (row) => row[col.key],
            header: col.label,
            cell: (info) => {
                const value = info.getValue();
                return col.formatter ? col.formatter(col.key, value) : String(value);
            },
        }));
        const aligns = new Map(resolved.map((col) => [String(col.key), col.align]));
        return { tableColumns: defs, alignById: aligns };
    }, [data, columns]);

    const table = useReactTable({
        data,
        columns: tableColumns,
        state: { sorting, pagination },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        autoResetPageIndex: false,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });

    return (
        <>
            <table>
                <thead>
                    {table.getHeaderGroups().map((group) => (
                        <tr key={group.id}>
                            {group.headers.map((header) => (
                                <th
                                    key={header.id}
                                    onClick={header.column.getToggleSortingHandler()}
                                    style={{
                                        cursor: "pointer",
                                        textAlign: alignById.get(header.column.id),
                                    }}
                                >
                                    {flexRender(
                                        header.column.columnDef.header,
                                        header.getContext(),
                                    )}
                                    {header.column.getIsSorted() === "asc"
                                        ? " ▲"
                                        : header.column.getIsSorted() === "desc"
                                          ? " ▼"
                                          : ""}
                                </th>
                            ))}
                        </tr>
                    ))}
                </thead>
                <tbody>
                    {table.getRowModel().rows.map((row) => (
                        <tr key={row.id}>
                            {row.getVisibleCells().map((cell) => (
                                <td
                                    key={cell.id}
                                    style={{ textAlign: alignById.get(cell.column.id) }}
                                >
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <div
                style={{ display: "flex", gap: "0.5em", alignItems: "center", marginTop: "0.25em" }}
            >
                <label>
                    Rows:{" "}
                    <select
                        value={pagination.pageSize}
                        onChange={(e) =>
                            setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })
                        }
                    >
                        {pageSizes.map((size) => (
                            <option key={size} value={size}>
                                {size}
                            </option>
                        ))}
                    </select>
                </label>
                <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                    Prev
                </button>
                <span>
                    {pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
                </span>
                <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                    Next
                </button>
            </div>
        </>
    );
}
