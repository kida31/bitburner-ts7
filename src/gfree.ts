import { NS, ScriptArg } from "@ns";
import { getCluster } from "/lib/cluster";
import { asTable } from "./lib/terminal/pretty";
import { singleInstance } from "./lib/magic";

function toRam(ns: NS, ref: ScriptArg): number {
    if (typeof (ref) === "string") {
        return ns.getScriptRam(ref);
    } else if (typeof (ref) === "number") {
        return ref;
    } else {
        throw TypeError("Expected number or string.")
    }
}

export async function main(ns: NS): Promise<void> {
    const data = ns.flags([
        ['hold', false]
    ]);
    const TARGET_FPS = 1;
    const REFRESH_INTERVAL = 1000 / TARGET_FPS;
    const fpsTracker = new FpsTracker();

    const holdAsTail: boolean = data.hold;

    ns.disableLog("ALL");
    const unit = ns.args[0] ? toRam(ns, ns.args[0]) : 0;

    function generateText() {
        const cluster = getCluster(ns, unit);
        cluster.servers = cluster.servers.filter(s => s.ramMax > 0);

        const totalUsedPc = Math.min(1, (cluster.ramUsed / cluster.ramMax)) * 100;

        return "INFO \n" +
            asTable(cluster.servers.map((srv) => {
                const usedPc = Math.min(1, (srv.ramUsed / srv.ramMax)) * 100;
                return {
                    // ...srv,
                    "host": srv.hostname,
                    "used": srv.ramUsed.toFixed(2),
                    "reserved": srv.ramReserved?.toFixed(2) ?? 0,
                    "max": srv.ramMax.toFixed(2),
                    "used %": `${usedPc.toFixed(1)}%`,
                }
            }), ["host", "used %", "used", "max", "reserved"]) +
            "\n" +
            `Total Usage: ${totalUsedPc.toFixed(2)}% (${cluster.ramUsed.toFixed(2)} / ${cluster.ramMax})\n`;

    }

    if (holdAsTail) {
        ns.ui.openTail();
        const styles = ns.ui.getStyles();
        const newFSize = Math.ceil(styles.fontSize * 0.8);
        ns.ui.setTailFontSize(newFSize)

        while (true) {
            ns.ui.setTailTitle(`GFREE - ${fpsTracker.fps.toFixed(1)} fps`);
            ns.clearLog()
            ns.print(generateText())
            fpsTracker.tick();
            await ns.sleep(REFRESH_INTERVAL)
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
            this.frameTimes.reduce((sum, time) => sum + time, 0) /
            this.frameTimes.length;

        return 1000 / avgFrameTime;
    }
}