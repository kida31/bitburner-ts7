import { NS, ProcessInfo } from "@ns";
import { ProcessInfoPlus, psAll } from "./lib/globalutils";
import { asTable } from "./lib/terminal/pretty";


export async function main(ns: NS): Promise<void> {
    const data = ns.flags([
        ["grep", ""],
        ["g", ""],
        ["i", false],
        ["a", false], // more info
        ["n", 50],
        ["orderby", ""],
        ["o", ""], // orderby
        ["descending", false],
        ["d", false],
    ]);
    const grep: string = data.grep || data.g;
    const ignoreCase: boolean = data.i;
    const showMore: boolean = data.a || data.all;
    const showLastN: number = data.n;
    const orderBy: keyof ProcessInfoPlus = data.orderby || data.o;
    const orderByDescending: boolean = data.descending || data.d;

    let ps = psAll(ns).map(p => ({
        ...p,
        income: ns.getScriptIncome(p.filename, p.hostname, ...p.args),
        exp: ns.getScriptExpGain(p.filename, p.hostname, ...p.args),
        ram: ns.getScriptRam(p.filename, p.hostname) * p.threads,
    }))

    if (!!grep) {
        if (grep.startsWith("/")) {
            ns.print("INFO Matching Regex");
            const ex = new RegExp(grep.substring(1), ignoreCase ? "i" : undefined);
            ps = ps.filter(p => ex.test(JSON.stringify(p)));
        } else {
            ns.print("INFO Matching String")
            ps = ps.filter(p => JSON.stringify(p).toLowerCase().includes(grep));
        }
    }

    if (orderBy) {
        ps = ps.sort((a, b) => {
            if (typeof a[orderBy] === "number" && typeof b[orderBy] === "number") {
                return (orderByDescending ? -1 : 1) * a[orderBy] - b[orderBy];
            } else {
                return (orderByDescending ? -1 : 1) * a[orderBy].toString().localeCompare(b[orderBy].toString());
            }
        });
    }


    const subset = ps.slice(Math.max(0, ps.length - showLastN)).map(p => {
        if (showMore) {
            return {
                ...p,
                income: ns.format.money(p.income),
                exp: ns.format.number(p.exp),
                ram: ns.format.ram(p.ram),
            }
        } else {
            const { income, exp, ram, ...rest } = p;
            return rest;
        }
    });

    ns.tprint(
        "INFO\n",
        asTable(subset, ["pid", "hostname", "filename", "threads", "args"]),
        `\nShowing ${subset.length} out of ${ps.length}`
    );
}
