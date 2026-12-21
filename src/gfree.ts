import { NS, ScriptArg } from "@ns";
import { getCluster } from "/lib/cluster";
import { asTable } from "./lib/terminal/pretty";
import { singleInstance } from "./lib/magic";
import { OverviewData, OverviewExtension } from "./lib/terminal/overview-ext";

function toRam(ns: NS, ref: ScriptArg): number {
    if (typeof ref === "string") {
        return ns.getScriptRam(ref);
    } else if (typeof ref === "number") {
        return ref;
    } else {
        throw TypeError("Expected number or string.");
    }
}

export async function main(ns: NS): Promise<void> {
    const data = ns.flags([["hold", false]]);
    const TARGET_FPS = 1;
    const REFRESH_INTERVAL = 1000 / TARGET_FPS;
    const fpsTracker = new FpsTracker();

    const holdAsTail: boolean = data.hold;

    ns.disableLog("ALL");
    await singleInstance(ns, "force", { ignoreArgs: true });

    const unit = ns.args[0] ? toRam(ns, ns.args[0]) : 0;
    const fRam = (r: number) => ns.format.ram(r, 2);

    ns.atExit(() => {
        OverviewExtension.remove(ns, "gfree");
    });

    function generateText() {
        const cluster = getCluster(ns, unit);
        cluster.servers = cluster.servers
            .filter((s) => s.ramMax > 0)
            .sort((a, b) => b.ramMax - a.ramMax);

        const totalUsedPc = Math.min(1, cluster.ramUsed / cluster.ramMax);
        const serverInfos = cluster.servers.map((srv) => {
            const usedPc = Math.min(1, srv.ramUsed / srv.ramMax);
            return {
                // ...srv,
                host: srv.hostname,
                used: fRam(srv.ramUsed),
                reserved: fRam(srv.ramReserved ?? 0),
                max: fRam(srv.ramMax),
                "used %": ns.format.percent(usedPc, 2),
            };
        });

        OverviewExtension.set<OverviewData>(ns, "gfree", {
            rows: [
                { label: "RAM\t............", value: "\n" },
                { label: "> Total", value: ns.format.ram(cluster.ramMax) },
                { label: "> Used%", value: ns.format.percent(totalUsedPc, 2) },
                { label: "> available", value: ns.format.ram(cluster.ramAvailable) },
                {
                    label: "> home",
                    value: ns.format.ram(ns.getServerMaxRam("home") - ns.getServerUsedRam("home")),
                },
                // { label: "Total RAM", value: ns.format.ram(cluster.ramMax), priority: 9.7 },
            ],
        });

        const columns: (keyof (typeof serverInfos)[number])[] = [
            "host",
            "used %",
            "used",
            "max",
            "reserved",
        ];

        return (
            "INFO \n" +
            asTable(serverInfos, columns) +
            "\n" +
            `Total Usage: ${ns.format.percent(totalUsedPc, 2)}% (${fRam(cluster.ramUsed)} / ${fRam(cluster.ramMax)})\n`
        );
    }

    if (holdAsTail) {
        ns.ui.openTail();
        const styles = ns.ui.getStyles();
        const newFSize = Math.ceil(styles.fontSize * 0.8);
        ns.ui.setTailFontSize(newFSize);

        while (true) {
            const cluster = getCluster(ns, unit);
            const totalUsedPc = Math.min(1, cluster.ramUsed / cluster.ramMax);

            ns.ui.setTailTitle(
                `GFREE (${ns.format.percent(totalUsedPc)} of ${ns.format.ram(cluster.ramMax)}) (${fpsTracker.fps.toFixed(1)}FPS)`,
            );
            ns.clearLog();
            ns.print(generateText());
            fpsTracker.tick();
            await ns.sleep(REFRESH_INTERVAL);
        }
    } else {
        ns.tprint(generateText());
    }
}

export class FpsTracker {
    private readonly historySize: number;
    private frameTimes: number[] = [];
    private lastFrame: number;

    constructor(historySize = 10) {
        this.historySize = historySize;
        this.lastFrame = Date.now();
    }

    /** Call once per frame. */
    public tick(): void {
        const now = Date.now();
        this.frameTimes.push(now - this.lastFrame);

        if (this.frameTimes.length > this.historySize) {
            this.frameTimes.shift();
        }

        this.lastFrame = now;
    }

    /** Average FPS over the last N frames. */
    public get fps(): number {
        if (this.frameTimes.length === 0) return 0;

        const avgFrameTime =
            this.frameTimes.reduce((sum, time) => sum + time, 0) / this.frameTimes.length;

        return 1000 / avgFrameTime;
    }
}
