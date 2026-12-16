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

    // Treat numeric-looking strings (e.g. from toFixed/toLocaleString) as
    // right-aligned numbers too, not just actual `number` values.
    const looksNumeric = /^-?\d+(?:\.\d+)?$/.test(text);
    const looksNumericWithSeparator = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text);

    return {
        text,
        alignRight: looksNumeric || looksNumericWithSeparator || text.startsWith('$') || text.endsWith('%')
    };
}

export function asTable(
    arr: unknown[],
    columns: string[] = [],
    showRemaining: boolean = true,
    replacer?: (col: string, val: any) => string,
): string {
    const allColumns = new Set<string>();
    const columnSizes = new Map<string, number>();

    // Collect columns and calculate their required widths.
    for (const obj of arr) {
        if (!obj) continue;

        const record = obj as TableRow;

        Object.keys(obj as object).forEach(key => {
            allColumns.add(key);

            const { text } = formatValue(record[key]);

            const prevSize = columnSizes.get(key) ?? 0;

            columnSizes.set(
                key,
                Math.max(prevSize, text.length, key.length)
            );
        });
    }

    // Validate requested columns.
    for (const col of columns) {
        if (!allColumns.has(col)) {
            throw Error(
                'Unknown column name: "' + col + '".\n' +
                Array.from(allColumns).join(', ')
            );
        }
    }

    // Requested columns first, in the given order; the remaining ones follow
    // in object-property order when showRemaining is enabled.
    const requested = new Set(columns);
    const remaining = Array.from(allColumns).filter(c => !requested.has(c));

    const orderedColumns = showRemaining
        ? [...columns, ...remaining]
        : columns;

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
            const originalValue = replacer === undefined ? record[key] : replacer(key, record[key]);
            const { text: value, alignRight } = formatValue(originalValue);
            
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