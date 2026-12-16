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
        return { text: "/", alignRight: false };
    }

    if (typeof value === "number" && !Number.isNaN(value)) {
        const text = Number.isInteger(value) ? value.toString() : value.toFixed(DECIMALS);

        return { text, alignRight: true };
    }

    const text = String(value);

    // Treat numeric-looking strings (e.g. from toFixed/toLocaleString) as
    // right-aligned numbers too, not just actual `number` values.
    const looksNumeric = /^-?\d+(?:\.\d+)?$/.test(text);
    const looksNumericWithSeparator = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text);

    return {
        text,
        alignRight:
            looksNumeric || looksNumericWithSeparator || text.startsWith("$") || text.endsWith("%"),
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

        Object.keys(obj as object).forEach((key) => {
            allColumns.add(key);

            const { text } = formatValue(record[key]);

            const prevSize = columnSizes.get(key) ?? 0;

            columnSizes.set(key, Math.max(prevSize, text.length, key.length));
        });
    }

    // Validate requested columns.
    for (const col of columns) {
        if (!allColumns.has(col)) {
            throw Error(
                'Unknown column name: "' + col + '".\n' + Array.from(allColumns).join(", "),
            );
        }
    }

    // Requested columns first, in the given order; the remaining ones follow
    // in object-property order when showRemaining is enabled.
    const requested = new Set(columns);
    const remaining = Array.from(allColumns).filter((c) => !requested.has(c));

    const orderedColumns = showRemaining ? [...columns, ...remaining] : columns;

    // Format header.
    let text = orderedColumns.map((col) => col.padEnd(columnSizes.get(col)!)).join("  ");

    text += "\n";

    // Format rows.
    for (const obj of arr) {
        if (!obj) continue;

        const record = obj as TableRow;

        orderedColumns.forEach((key) => {
            const originalValue = replacer === undefined ? record[key] : replacer(key, record[key]);
            const { text: value, alignRight } = formatValue(originalValue);

            const width = columnSizes.get(key)!;

            text += alignRight ? value.padStart(width) : value.padEnd(width);

            text += "  ";
        });

        text += "\n";
    }

    return text;
}

const SPARK_BLOCKS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

/**
 * Horizontal bar chart as plain text; the largest value fills `width` cells.
 * Negative and non-finite values render an empty bar with their original text.
 */
export function asBarChart(
    rows: [label: string, value: number][],
    width: number = 30,
    showText: boolean = true,
): string {
    if (rows.length === 0) return "";

    const finite = rows.map(([, value]) => (Number.isFinite(value) ? value : 0));
    const max = Math.max(0, ...finite);
    const labelWidth = Math.max(...rows.map(([label]) => label.length));
    const formatted = rows.map(([, value]) => formatValue(value).text);
    const valueWidth = Math.max(...formatted.map((text) => text.length));

    return rows
        .map(([label], i) => {
            const cells = max > 0 ? Math.round((Math.max(0, finite[i]) / max) * width) : 0;
            return `${label.padEnd(labelWidth)}  ${"█".repeat(cells).padEnd(width)}` + showText
                ? `  ${formatted[i].padStart(valueWidth)}`
                : "";
        })
        .join("\n");
}

/**
 * One-line sparkline of a history series using eighth-height blocks.
 * Series longer than `width` are averaged into buckets; flat series draw mid-height.
 */
export function asSparkline(values: number[], width: number = 40): string {
    if (values.length === 0 || width <= 0) return "";

    const clean = values.map((value) => (Number.isFinite(value) ? value : 0));
    const count = Math.min(clean.length, width);
    const step = clean.length / count;
    const sampled: number[] = [];
    for (let i = 0; i < count; i++) {
        const start = Math.floor(i * step);
        const end = Math.max(Math.floor((i + 1) * step), start + 1);
        const bucket = clean.slice(start, end);
        sampled.push(bucket.reduce((sum, v) => sum + v, 0) / bucket.length);
    }

    const min = Math.min(...sampled);
    const max = Math.max(...sampled);
    const last = SPARK_BLOCKS.length - 1;
    return sampled
        .map((value) => {
            if (max === min) return min === 0 ? SPARK_BLOCKS[0] : SPARK_BLOCKS[3];
            return SPARK_BLOCKS[Math.round(((value - min) / (max - min)) * last)];
        })
        .join("");
}
