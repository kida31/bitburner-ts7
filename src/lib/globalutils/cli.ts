import { NS } from "@ns";

const REFRESH_RATE = 1;

interface LogAppOptions {
    getContent: () => Promise<string>;
    getTitle?: () => Promise<string>;
    refreshInterval?: number;
}

export async function runLogApp(
    ns: NS,
    {
        getContent,
        getTitle = async () => "",
        refreshInterval = 1000,
    }: LogAppOptions
): Promise<void> {
    ns.ui.openTail();

    const styles = ns.ui.getStyles();
    ns.ui.setTailFontSize(
        Math.ceil(styles.fontSize * 0.8)
    );

    while (true) {
        try {
            const [title, content] = await Promise.all([
                getTitle(),
                getContent(),
            ]);

            ns.ui.setTailTitle(title);
            ns.clearLog();
            ns.print(content);
        } catch (error) {
            ns.clearLog();
            ns.print(`Error: ${String(error)}`);
        }

        await ns.sleep(refreshInterval);
    }
}

abstract class LogApp {
    refreshRate: number = REFRESH_RATE;
    fontSize: number = 0.8;

    async getTitle(ns: NS): Promise<string> {
        return "";
    }

    abstract getContent(ns: NS): Promise<string>;


    async render(ns: NS) {
        ns.ui.openTail();

        {
            const styles = ns.ui.getStyles();
            const newFSize = Math.ceil(styles.fontSize * this.fontSize);
            ns.ui.setTailFontSize(newFSize)
        }

        while (true) {
            const title = await this.getTitle(ns);
            if (!!title) {
                ns.ui.setTailTitle(title);
            }
            ns.clearLog()
            ns.print(await this.getContent(ns))
            await ns.sleep(1000 / this.refreshRate);
        }
    }
}

