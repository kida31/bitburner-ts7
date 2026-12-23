import { NS } from "@ns";
import React, { useEffect, useRef } from "react";

// Tail chrome not counted by the content box:
// width = 2px borders + ~16px always-present scrollbar
// height = 33px title bar + 1px border
const TAIL_WIDTH_EXTRA = 20;
const TAIL_HEIGHT_EXTRA = 36;

/** Tail windows resize according to react content */
export function FlexTail({ ns, children }: { ns: NS; children: React.ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === "undefined") return;

        let raf = 0;
        let last = "";

        const fit = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const r = el.getBoundingClientRect();
                const w = Math.ceil(r.width + TAIL_WIDTH_EXTRA);
                const h = Math.ceil(r.height + TAIL_HEIGHT_EXTRA);
                const key = `${w}x${h}`;
                if (key === last) return;
                last = key;
                ns.ui.resizeTail(w, h);
            });
        };

        const ro = new ResizeObserver(fit);
        ro.observe(el);
        fit();

        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
        };
    }, [ns]);

    return (
        <div
            ref={ref}
            style={{
                width: "fit-content",
                whiteSpace: "nowrap",
            }}
        >
            {children}
        </div>
    );
}
