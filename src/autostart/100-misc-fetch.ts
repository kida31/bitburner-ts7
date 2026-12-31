import { NS } from "@ns";
import { OverviewExtra, OverviewExtraData } from "/lib/terminal/overview-ext";
import { singleInstance } from "/lib/magic";

const DATA_KEY = "extra";

interface DataObject {
    update(): DataObject; // data update
    rows(): [string, string][]; // idempotent creating of data
}

/** Misc script to fetch data and present in overview extra */
export async function main(ns: NS): Promise<void> {
    ns.disableLog("ALL");
    ns.clearLog();
    await singleInstance(ns, "force", { ignoreArgs: true });

    ns.atExit(() => OverviewExtra.remove(ns, DATA_KEY));

    const stuff = [FactionFavor(ns)];

    while (true) {
        const rows = stuff.flatMap((s) => s.update().rows());

        OverviewExtra.set<OverviewExtraData>(ns, DATA_KEY, { rows });
        await ns.sleep(2000);
    }
}

function FactionFavor(ns: NS): DataObject {
    let thisFaction: string | undefined = undefined;
    const gainHistory: { value: number; timestamp: number }[] = [];
    function getDeltaPerMinute(): number {
        if (gainHistory.length < 2) return 0;
        const last = gainHistory[gainHistory.length - 1];
        const first = gainHistory[0];
        return (60 * 1000 * (last.value - first.value)) / (last.timestamp - first.timestamp);
    }
    let obj: DataObject = {
        update: () => {
            const work = ns.singularity.getCurrentWork();
            if (work && work.type === "FACTION") {
                if (thisFaction !== work.factionName) {
                    thisFaction = work.factionName;
                    gainHistory.splice(0, gainHistory.length);
                }
                gainHistory.push({
                    value: ns.singularity.getFactionFavorGain(work.factionName),
                    timestamp: performance.now(),
                });
                while (gainHistory.length > 10) {
                    gainHistory.shift();
                }
            } else {
                gainHistory.splice(0, gainHistory.length);
            }
            return obj;
        },
        rows: () => {
            const work = ns.singularity.getCurrentWork();
            if (work && work.type === "FACTION") {
                const favorGain = gainHistory[gainHistory.length - 1].value;
                const favor = ns.singularity.getFactionFavor(work.factionName);
                const dpm = getDeltaPerMinute();
                return [
                    ["Faction", work.factionName],
                    ["Favor Total", `${ns.format.number(favor + favorGain, 2)}`],
                    ["Favor Growth", `${dpm > 0 ? "+" : "-"}${ns.format.number(dpm, 1)}/min`],
                ];
            } else {
                return [];
            }
        },
    };
    return obj;
}
