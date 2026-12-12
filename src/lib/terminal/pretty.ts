
type TableRow = Record<string, unknown>;

const DECIMALS = 2;

/**
 * Converts a value into its display representation and determines alignment.
 */
function formatValue(value: unknown): {
    text: string;
    alignRight: boolean;
} {
    if (value == null) {
        return { text: '/', alignRight: false };
    }

    if (typeof value === 'number' && !Number.isNaN(value)) {
        const text = Number.isInteger(value)
            ? value.toString()
            : value.toFixed(DECIMALS);

        return { text, alignRight: true };
    }

    const text = String(value);

    return {
        text,
        alignRight: text.startsWith('$') || text.endsWith('%')
    };
}

export function asTable(
    arr: unknown[],
    onlyColumns: string[] = [],
    excludedColumns: string[] = []
): string {
    const columns = new Set<string>();
    const columnSizes = new Map<string, number>();

    // Collect columns and calculate their required widths.
    for (const obj of arr) {
        if (!obj) continue;

        const record = obj as TableRow;

        Object.keys(obj as object).forEach(key => {
            columns.add(key);

            const { text } = formatValue(record[key]);

            const prevSize = columnSizes.get(key) ?? 0;

            columnSizes.set(
                key,
                Math.max(prevSize, text.length, key.length)
            );
        });
    }

    // Validate requested columns.
    for (const col of onlyColumns) {
        if (!columns.has(col)) {
            throw Error(
                'Unknown column name: "' + col + '".\n' +
                Array.from(columns).join(', ')
            );
        }
    }

    for (const col of excludedColumns) {
        if (!columns.has(col)) {
            throw Error(
                'Unknown column name: "' + col + '".\n' +
                Array.from(columns).join(', ')
            );
        }
    }

    const orderedColumns = onlyColumns.length > 0
        ? onlyColumns
        : Array.from(columns).filter(c => !excludedColumns.includes(c));

    // Format header.
    let text = orderedColumns
        .map(col => col.padEnd(columnSizes.get(col)!))
        .join('  ');

    text += '\n';

    // Format rows.
    for (const obj of arr) {
        if (!obj) continue;

        const record = obj as TableRow;

        orderedColumns.forEach(key => {
            const { text: value, alignRight } = formatValue(record[key]);
            const width = columnSizes.get(key)!;

            text += alignRight
                ? value.padStart(width)
                : value.padEnd(width);

            text += '  ';
        });

        text += '\n';
    }

    return text;
}
