import React from '@react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';

type ColumnAlign = 'left' | 'right' | 'center';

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
  columns: ColumnDefinition<T>[] | undefined
): ResolvedColumn<T>[] {
  const resolved: ResolvedColumn<T>[] = [];
  const seen = new Set<string>();
  for (const col of columns ?? []) {
    const key = typeof col === 'object' ? col.key : col;
    if (seen.has(String(key))) continue;
    seen.add(String(key));
    resolved.push(
      typeof col === 'object'
        ? {
            key,
            label: col.label ?? String(key),
            align: col.align ?? 'left',
            formatter: col.formatter as
              | ((col: keyof T, value: unknown) => string)
              | undefined,
          }
        : { key, label: String(key), align: 'left' }
    );
  }
  if (columns !== undefined) return resolved;

  for (const row of data) {
    if (row === null || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (seen.has(key)) continue;
      seen.add(key);
      resolved.push({ key: key as keyof T, label: key, align: 'left' });
    }
  }
  return resolved;
}

export function TSTable<T>({ data, columns }: TSTableProps<T>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const { tableColumns, alignById } = React.useMemo(() => {
    const resolved = resolveColumns(data, columns);
    const defs: ColumnDef<T>[] = resolved.map((col) => ({
      id: String(col.key),
      accessorFn: (row) => row[col.key],
      header: col.label,
      cell: (info) => {
        const value = info.getValue();
        return col.formatter
          ? col.formatter(col.key, value)
          : String(value);
      },
    }));
    const aligns = new Map(
      resolved.map((col) => [String(col.key), col.align])
    );
    return { tableColumns: defs, alignById: aligns };
  }, [data, columns]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <table>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => (
              <th
                key={header.id}
                onClick={header.column.getToggleSortingHandler()}
                style={{
                  cursor: 'pointer',
                  textAlign: alignById.get(header.column.id),
                }}
              >
                {flexRender(header.column.columnDef.header, header.getContext())}
                {header.column.getIsSorted() === 'asc'
                  ? ' ▲'
                  : header.column.getIsSorted() === 'desc'
                    ? ' ▼'
                    : ''}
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
  );
}
