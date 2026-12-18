import { NS, ReactNode } from "@ns";

type ReactTailProps = {
    ns: NS;
    title?: string | (() => string) | (() => Promise<string>) | Function;
    component: ReactNode;
    onUpdate?: () => Promise<void>;
    intervalMs?: number;
};

// TODO test
export async function runReactApp(opts: ReactTailProps) {
    const { ns, component, title: titleOrFetch, onUpdate, intervalMs } = opts;

    const isDynamicTitle = typeof titleOrFetch === "function";
    const resolvedTitle: string | undefined = isDynamicTitle ? await titleOrFetch() : titleOrFetch;

    if (resolvedTitle) {
        ns.ui.setTailTitle(resolvedTitle);
    }

    if (onUpdate || isDynamicTitle) {
        if (!intervalMs) {
            throw Error("Cannot run callbacks or updates without interval");
        }
    }

    ns.printRaw(component);
    while (intervalMs) {
        if (isDynamicTitle) {
            const title = await titleOrFetch();
            if (title) {
                ns.ui.setTailTitle(title);
            }
        }

        onUpdate?.();
        await ns.asleep(intervalMs);
    }
}
