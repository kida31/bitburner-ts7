// TODO: scrap #scrap
import { AutocompleteData, FactionName, NS, ScriptArg } from "@ns";
import { singleInstance } from "./lib/magic";

let _factionHash = "";
let _augList: { name: string; factions: FactionName[] }[] = [];

// buy any and all augments
export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force", { ignoreArgs: true });
    const { nf, neuroflux } = ns.flags([
        ["nf", false],
        ["neuroflux", false],
    ]);

    ns.clearLog();
    ns.disableLog("ALL");

    const includeNeuroflux = nf || neuroflux;

    while (true) {
        const budget = ns.getServerMoneyAvailable("home");
        const augList = getAugList(ns);
        const ownedAugs = ns.singularity.getOwnedAugmentations(true);
        const availableAugs = augList
            .map((aug) => ({ ...aug, price: ns.singularity.getAugmentationPrice(aug.name) }))
            .filter((aug) => {
                // Remove already owned. (Except for neuroflux);
                if (ownedAugs.some((a) => a === aug.name)) {
                    if (includeNeuroflux && aug.name === "NeuroFlux Governor") {
                        // ignore
                    } else {
                        return false;
                    }
                }

                // Check price
                if (aug.price > budget) {
                    ns.print(aug.name, " - too expensive");
                    return false;
                }

                // Check pre-req augs
                const reqAugs = ns.singularity.getAugmentationPrereq(aug.name);
                if (!reqAugs.every((a) => ownedAugs.includes(a))) {
                    return false;
                }

                // Check rep requirements
                aug.factions = aug.factions.filter(
                    (faction: FactionName) =>
                        ns.singularity.getFactionRep(faction) >
                        ns.singularity.getAugmentationRepReq(aug.name),
                );

                if (aug.factions.length === 0) {
                    ns.print(aug.name, " - no factions offer");
                    return false;
                }

                return true;
            });

        if (availableAugs.length === 0) {
            ns.print("nothing to buy...");
            await ns.sleep(60_000);
            continue;
        }

        const orderedByPriceDesc = availableAugs.sort((a, b) => b.price - a.price);
        const candidate = orderedByPriceDesc[0];

        ns.print(`INFO [${candidate.factions[0]}] `, candidate.name, "?");
        if (ns.singularity.purchaseAugmentation(candidate.factions[0], candidate.name)) {
            ns.print("SUCCESS Purchased");
            ns.tprint(
                `SUCCESS Purchased '${candidate.name}' for ${ns.format.money(candidate.price)}`,
            );
        } else {
            throw Error("Failed to buy? wtf");
        }
    }
}

function getAugList(ns: NS) {
    const joinedFactions = ns.getPlayer().factions;
    if (_factionHash === JSON.stringify(joinedFactions)) return _augList;

    ns.tprint("Regenerating aug list...");

    const augMap: Record<string, FactionName[]> = {}; // augName: [faction1, faction2]
    for (const faction of joinedFactions) {
        const theirAugs = ns.singularity.getAugmentationsFromFaction(faction);
        for (const aug of theirAugs) {
            augMap[aug] ??= [];
            augMap[aug].push(faction);
        }
    }

    _augList = Object.entries(augMap).map(([name, factions]) => ({
        name,
        factions,
    }));
    _factionHash = JSON.stringify(joinedFactions);
    return _augList;
}

/**
 * @param {AutocompleteData} data - context about the game, useful when autocompleting
 * @param {string[]} args - current arguments, not including "run script.js"
 * @returns {string[]} - the array of possible autocomplete options
 */
export function autocomplete(data: AutocompleteData, args: ScriptArg[]) {
    return [];
}
