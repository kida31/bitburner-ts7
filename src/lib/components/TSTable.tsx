import React from "@react";
import {
    flexRender,
    getCoreRowModel,
    getExpandedRowModel,
    getFilteredRowModel,
    getGroupedRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
    type ColumnDef,
    type ExpandedState,
    type FilterFn,
    type OnChangeFn,
    type PaginationState,
    type SortingState,
    type Table,
    type VisibilityState,
} from "@tanstack/react-table";
import { useEffect, useMemo, useState, type ReactNode } from "react";

type ColumnAlign = "left" | "right" | "center";
export type ColumnAggregate = "sum" | "avg" | "min" | "max" | "count";

export type ColumnDefinition<T> =
    | keyof T
    | {
          [K in keyof T]: {
              key: K;
              label?: string;
              align?: ColumnAlign;
              formatter?: (col: K, value: T[K], row: T, expanded: boolean) => ReactNode;
              aggregate?: ColumnAggregate;
              initiallyHidden?: boolean;
          };
      }[keyof T];

export type TSTableProps<T> = {
    data: T[];
    columns?: ColumnDefinition<T>[];
    groupBy?: keyof T;
    enableFiltering?: boolean;
    filter?: string;
    onFilterChange?: (value: string) => void;
    columnVisibility?: VisibilityState;
    onColumnVisibilityChange?: OnChangeFn<VisibilityState>;
    pageSize?: number;
    defaultExpanded?: boolean;
    paginateExpandedRows?: boolean;
    rowActions?: (row: T) => ReactNode;
    getRowId?: (row: T, index: number) => string;
    getSubRows?: (row: T) => T[] | undefined;
};

type ResolvedColumn<T> = {
    key: keyof T;
    label: string;
    align: ColumnAlign;
    formatter?: (col: keyof T, value: unknown, row: T, expanded: boolean) => ReactNode;
    aggregate?: ColumnAggregate;
    initiallyHidden?: boolean;
};

type ColumnMeta = {
    align?: ColumnAlign;
    label?: string;
};

const AGGREGATE_FNS: Record<ColumnAggregate, "sum" | "mean" | "min" | "max" | "count"> = {
    sum: "sum",
    avg: "mean",
    min: "min",
    max: "max",
    count: "count",
};

const ACTIONS_COLUMN_ID = "__actions";
const TOGGLE_COLUMN_ID = "__toggleColumns";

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
                          | ((col: keyof T, value: unknown, row: T, expanded: boolean) => ReactNode)
                          | undefined,
                      aggregate: col.aggregate,
                      initiallyHidden: col.initiallyHidden,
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

export function matchesFilter(text: string, filter: string): boolean {
    return text.toLowerCase().includes(filter.toLowerCase());
}

export function filterText(value: unknown): string {
    return value === null || value === undefined ? "" : String(value);
}

function alignOf(column: { columnDef: { meta?: unknown } }): ColumnAlign | undefined {
    return (column.columnDef.meta as ColumnMeta | undefined)?.align;
}

const PAGE_SIZE_STEPS = [5, 10, 20, 40, 60, 80, 100, 150, 200];
const DEFAULT_PAGE_SIZE = 10;

export function pageSizesFor(rowCount: number): number[] {
    const max = Math.min(200, Math.max(DEFAULT_PAGE_SIZE, rowCount));
    return PAGE_SIZE_STEPS.filter((size) => size <= max);
}

export function useTSTable<T>({
    data,
    columns,
    groupBy,
    enableFiltering,
    filter,
    onFilterChange,
    columnVisibility,
    onColumnVisibilityChange,
    pageSize,
    defaultExpanded,
    paginateExpandedRows = true,
    rowActions,
    getRowId,
    getSubRows,
}: TSTableProps<T>): Table<T> {
    const treeEnabled = getSubRows !== undefined;
    const startExpanded = defaultExpanded ?? false;
    const [sorting, setSorting] = useState<SortingState>([]);
    const [internalFilter, setInternalFilter] = useState("");
    const [expanded, setExpanded] = useState<ExpandedState>(startExpanded ? true : {});
    const defaultPageSize = pageSize && pageSize > 0 ? pageSize : DEFAULT_PAGE_SIZE;
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: defaultPageSize,
    });

    useEffect(() => {
        const nextSize = pageSize && pageSize > 0 ? pageSize : DEFAULT_PAGE_SIZE;
        setPagination((p) => (p.pageSize === nextSize ? p : { pageIndex: 0, pageSize: nextSize }));
    }, [pageSize]);

    const explicitResolved = useMemo(
        () => (columns !== undefined ? resolveColumns([], columns) : []),
        [columns],
    );
    const autoResolved = useMemo(
        () => (columns === undefined ? resolveColumns(data, undefined) : []),
        [data, columns],
    );
    const resolved = columns === undefined ? autoResolved : explicitResolved;

    const [internalVisibility, setInternalVisibility] = useState<VisibilityState>({});
    const initiallyHiddenIds = useMemo(
        () => resolved.filter((col) => col.initiallyHidden).map((col) => String(col.key)),
        [resolved],
    );
    const visibility = useMemo<VisibilityState>(() => {
        if (columnVisibility !== undefined) return columnVisibility;
        if (initiallyHiddenIds.length === 0) return internalVisibility;
        const next = { ...internalVisibility };
        for (const id of initiallyHiddenIds) {
            if (!(id in next)) next[id] = false;
        }
        return next;
    }, [columnVisibility, internalVisibility, initiallyHiddenIds]);
    const setVisibility: OnChangeFn<VisibilityState> = (updater) => {
        if (columnVisibility !== undefined) {
            onColumnVisibilityChange?.(updater);
        } else {
            setInternalVisibility(updater);
        }
    };

    const { tableColumns, grouping } = useMemo(() => {
        const defs: ColumnDef<T>[] = resolved.map((col) => ({
            id: String(col.key),
            accessorFn: (row) => row[col.key],
            header: col.label,
            meta: { align: col.align, label: col.label } satisfies ColumnMeta,
            ...(col.aggregate ? { aggregationFn: AGGREGATE_FNS[col.aggregate] } : {}),
            cell: (info) => {
                if (info.cell.getIsPlaceholder()) return null;
                if (info.row.getIsGrouped() && info.cell.getIsAggregated() && !col.aggregate) {
                    return null;
                }
                const value = info.getValue();
                return col.formatter
                    ? col.formatter(
                          col.key,
                          value,
                          info.row.original,
                          info.row.getIsExpanded(),
                      )
                    : String(value);
            },
        }));
        if (rowActions) {
            defs.push({
                id: ACTIONS_COLUMN_ID,
                header: "",
                meta: { align: "left" } satisfies ColumnMeta,
                cell: (info) => (info.row.getIsGrouped() ? null : rowActions(info.row.original)),
                enableSorting: false,
                enableGrouping: false,
                enableGlobalFilter: false,
                enableHiding: false,
            });
        }
        if (initiallyHiddenIds.length > 0) {
            defs.push({
                id: TOGGLE_COLUMN_ID,
                header: ({ table: t }) => {
                    const expanded = initiallyHiddenIds.every(
                        (id) => t.getColumn(id)?.getIsVisible() ?? true,
                    );
                    return (
                        <button
                            type="button"
                            aria-label={expanded ? "Hide columns" : "Show columns"}
                            aria-expanded={expanded}
                            onClick={() =>
                                t.setColumnVisibility((prev) => {
                                    const next = { ...prev };
                                    for (const id of initiallyHiddenIds) next[id] = !expanded;
                                    return next;
                                })
                            }
                            style={{
                                cursor: "pointer",
                                background: "none",
                                border: "none",
                                padding: 0,
                                font: "inherit",
                                color: "inherit",
                                lineHeight: "inherit",
                            }}
                        >
                            {expanded ? "◄" : "►"}
                        </button>
                    );
                },
                cell: () => null,
                meta: { align: "center" } satisfies ColumnMeta,
                enableSorting: false,
                enableGrouping: false,
                enableGlobalFilter: false,
                enableHiding: false,
            });
        }
        const groupingIds =
            groupBy !== undefined && resolved.some((col) => String(col.key) === String(groupBy))
                ? [String(groupBy)]
                : [];
        return { tableColumns: defs, grouping: groupingIds };
    }, [resolved, groupBy, rowActions, initiallyHiddenIds]);

    const groupingEnabled = grouping.length > 0;
    const expandable = groupingEnabled || treeEnabled;
    const groupingKey = grouping.join(",");
    const filteringEnabled = enableFiltering === true || filter !== undefined;
    const globalFilter = filter !== undefined ? filter : internalFilter;

    useEffect(() => {
        setExpanded(startExpanded ? true : {});
    }, [groupingKey, startExpanded]);

    const setGlobalFilter: OnChangeFn<string> = (updater) => {
        const next =
            typeof updater === "function"
                ? (updater as (old: string) => string)(globalFilter)
                : updater;
        if (filter !== undefined) {
            onFilterChange?.(next);
        } else {
            setInternalFilter(next);
        }
        setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
    };

    const globalFilterFn: FilterFn<T> = (row, columnId, filterValue) => {
        return matchesFilter(filterText(row.getValue(columnId)), String(filterValue));
    };

    const table = useReactTable({
        data,
        columns: tableColumns,
        state: {
            sorting,
            pagination,
            ...(groupingEnabled ? { grouping } : {}),
            ...(expandable ? { expanded } : {}),
            ...(filteringEnabled ? { globalFilter } : {}),
            columnVisibility: visibility,
        },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        ...(expandable ? { onExpandedChange: setExpanded } : {}),
        ...(filteringEnabled
            ? {
                  onGlobalFilterChange: setGlobalFilter,
                  globalFilterFn,
                  filterFromLeafRows: treeEnabled,
                  getFilteredRowModel: getFilteredRowModel(),
                  getColumnCanGlobalFilter: () => true,
              }
            : {}),
        onColumnVisibilityChange: setVisibility,
        ...(groupingEnabled ? { getGroupedRowModel: getGroupedRowModel() } : {}),
        ...(expandable ? { getExpandedRowModel: getExpandedRowModel() } : {}),
        autoResetPageIndex: false,
        autoResetExpanded: false,
        paginateExpandedRows,
        ...(getRowId ? { getRowId } : {}),
        ...(getSubRows ? { getSubRows } : {}),
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });

    const pageCount = table.getPageCount();
    useEffect(() => {
        if (pageCount > 0 && pagination.pageIndex >= pageCount) {
            setPagination((p) => ({ ...p, pageIndex: Math.max(0, pageCount - 1) }));
        }
    }, [pageCount, pagination.pageIndex]);

    return table;
}

export function TSTable<T>(props: TSTableProps<T>) {
    const { data, enableFiltering, filter, onFilterChange, getSubRows } = props;
    const table = useTSTable(props);
    const treeEnabled = getSubRows !== undefined;
    const pagination = table.getState().pagination;
    const rowCount = treeEnabled ? table.getPrePaginationRowModel().rows.length : data.length;
    const pageSizes = pageSizesFor(Math.max(rowCount, pagination.pageSize));
    const pageSizeOptions = pageSizes.includes(pagination.pageSize)
        ? pageSizes
        : [...pageSizes, pagination.pageSize].sort((a, b) => a - b);
    const stripe = (i: number) => (i % 2 ? "rgba(128, 128, 128, 0.05)" : undefined);
const CELL_STYLE: React.CSSProperties = { padding: ".1em .4em" };
    return (
        <>
            {enableFiltering && (
                <div style={{ marginBottom: "0.25em" }}>
                    <input
                        value={String(table.getState().globalFilter ?? "")}
                        onChange={(e) => table.setGlobalFilter(e.target.value)}
                        readOnly={filter !== undefined && !onFilterChange}
                        placeholder="Filter"
                        style={{ width: "100%" }}
                    />
                </div>
            )}
            <table style={{borderCollapse: "collapse"}}>
                <thead>
                    {table.getHeaderGroups().map((group) => (
                        <tr key={group.id}>
                            {group.headers.map((header, i) => {
                                const canSort = header.column.getCanSort();
                                return (
                                    <th
                                        key={header.id}
                                        onClick={
                                            canSort
                                                ? header.column.getToggleSortingHandler()
                                                : undefined
                                        }
                                        style={{
                                            ...CELL_STYLE,
                                            cursor: canSort ? "pointer" : undefined,
                                            textAlign: alignOf(header.column),
                                            backgroundColor: stripe(i),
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
                                );
                            })}
                        </tr>
                    ))}
                </thead>
                <tbody>
                    {table.getRowModel().rows.map((row) => (
                        <tr
                            key={row.id}
                            style={
                                row.getIsGrouped() ||
                                (treeEnabled && row.depth === 0 && row.getCanExpand())
                                    ? { fontWeight: "bold" }
                                    : undefined
                            }
                        >
                            {row.getVisibleCells().map((cell, i) => {
                                if (cell.getIsGrouped()) {
                                    const label =
                                        (cell.column.columnDef.meta as ColumnMeta | undefined)
                                            ?.label ?? "";
                                    return (
                                        <td
                                            key={cell.id}
                                            style={{
                                                ...CELL_STYLE,
                                                textAlign: alignOf(cell.column),
                                                backgroundColor: stripe(i),
                                            }}
                                        >
                                            <span
                                                onClick={row.getToggleExpandedHandler()}
                                                style={{
                                                    cursor: "pointer",
                                                    userSelect: "none",
                                                }}
                                            >
                                                {row.getIsExpanded() ? "▾" : "▸"} {label}:{" "}
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext(),
                                                )}{" "}
                                                ({row.subRows.length})
                                            </span>
                                        </td>
                                    );
                                }
                                const content = cell.getIsPlaceholder()
                                    ? null
                                    : flexRender(
                                          cell.column.columnDef.cell,
                                          cell.getContext(),
                                      );
                                if (treeEnabled && i === 0) {
                                    return (
                                        <td
                                            key={cell.id}
                                            style={{
                                                ...CELL_STYLE,
                                                textAlign: alignOf(cell.column),
                                                backgroundColor: stripe(i),
                                            }}
                                        >
                                            <span
                                                style={{
                                                    paddingLeft: `${row.depth * 1.2}em`,
                                                }}
                                            >
                                                {row.getCanExpand() ? (
                                                    <span
                                                        onClick={row.getToggleExpandedHandler()}
                                                        style={{
                                                            display: "inline-block",
                                                            width: "1em",
                                                            cursor: "pointer",
                                                            userSelect: "none",
                                                        }}
                                                    >
                                                        {row.getIsExpanded() ? "▾" : "▸"}
                                                    </span>
                                                ) : (
                                                    <span
                                                        style={{
                                                            display: "inline-block",
                                                            width: "1em",
                                                        }}
                                                    />
                                                )}
                                                {content}
                                            </span>
                                        </td>
                                    );
                                }
                                return (
                                    <td
                                        key={cell.id}
                                        style={{
                                            ...CELL_STYLE,
                                            textAlign: alignOf(cell.column),
                                            backgroundColor: stripe(i),
                                        }}
                                    >
                                        {content}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
            <div
                style={{
                    display: "flex",
                    gap: "0.5em",
                    alignItems: "center",
                    marginTop: "0.25em",
                }}
            >
                <label>
                    {props.paginateExpandedRows === false && table.getState().grouping.length > 0
                        ? "Groups:"
                        : "Rows:"}{" "}
                    <select
                        value={pagination.pageSize}
                        onChange={(e) =>
                            table.setPagination({
                                pageIndex: 0,
                                pageSize: Number(e.target.value),
                            })
                        }
                    >
                        {pageSizeOptions.map((size) => (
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
