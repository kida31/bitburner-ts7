import { NS } from "@ns";

export type CloudUpgradeOption = {
    type: "purchase" | "upgrade";
    cost: number;
    ramGain: number;
    value: number; // ram per dollar
    purchase: () => boolean;
};

const DEFAULT_CLOUD_SERVER_NAME = "cld";
const DEFAULT_RAM_FOR_PURCHASE = 32;
const VALUE_BAND = Math.log(1.1);

function renameAll(ns: NS, baseName: string) {
    let i: number = 0;
    ns.cloud.getServerNames().forEach((n) => {
        for (; i < 100; i++) {
            if (ns.cloud.renameServer(n, `${baseName}-${i}`)) {
                break;
            }
        }
    });
}

function calcOptions(ns: NS): CloudUpgradeOption[] {
    const ownedServers = ns.cloud.getServerNames().map((name) => ns.getServer(name));

    const options: CloudUpgradeOption[] = ownedServers.map((server) => {
        const newRam = server.maxRam * 2;
        const ramGain = newRam - server.maxRam;
        const cost = ns.cloud.getServerUpgradeCost(server.hostname, newRam);

        return {
            cost,
            ramGain,
            value: ramGain / cost,
            purchase: () => ns.cloud.upgradeServer(server.hostname, newRam),
            type: "upgrade",
            description: server.hostname,
        };
    });

    const canPurchase = ns.cloud.getServerNames().length < ns.cloud.getServerLimit();
    if (canPurchase) {
        const ram = DEFAULT_RAM_FOR_PURCHASE;
        const cost = ns.cloud.getServerCost(ram);
        options.push({
            cost,
            ramGain: ram,
            value: ram / cost,
            purchase: () => !!ns.cloud.purchaseServer(DEFAULT_CLOUD_SERVER_NAME, ram),
            type: "purchase",
        });
    }

    return options.sort((a, b) => a.cost - b.cost);
}

// Upgrades sorted by ~10% value bands, then highest cost, then upgrades over purchases.
export function sortedUpgradeOptions(
    arr: CloudUpgradeOption[],
    budget: number = -1,
): CloudUpgradeOption[] {
    const options = arr
        .filter((o) => budget < 0 || o.cost <= budget)
        .sort((a, b) => {
            const tierA = Math.round(Math.log(a.value) / VALUE_BAND);
            const tierB = Math.round(Math.log(b.value) / VALUE_BAND);
            if (tierA !== tierB) return tierB - tierA; // 1) best value band
            if (b.cost !== a.cost) return b.cost - a.cost; // 2) highest cost
            const typeOrder = ["upgrade", "purchase"] as const satisfies (typeof a.type)[]; // 3) upgrades before purchases
            return typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type);
        });

    return options;
}

function getBestValue(ns: NS, budget: number): CloudUpgradeOption | undefined {
    return sortedUpgradeOptions(calcOptions(ns), budget)[0];
}

export function estimatePurchase(
    ns: NS,
    budgetFraction: number,
): { cost: number; gain: number } | undefined {
    if (budgetFraction > 1 || budgetFraction <= 0) {
        throw RangeError("Fraction should be between 0.0 and 1.0");
    }

    const spendingBudgetFlat = ns.getServerMoneyAvailable("home") * budgetFraction;

    const example = getBestValue(ns, spendingBudgetFlat);
    if (!example) {
        return undefined;
    }
    const Q_UNIT = 2; // Quantized to convenient RAM
    const ramPerMoney = example.ramGain / example.cost;
    const ramEstimate = Math.floor((ramPerMoney * spendingBudgetFlat) / Q_UNIT) * Q_UNIT;
    const costEstimate = Math.ceil(ramEstimate / ramPerMoney);
    return { cost: costEstimate, gain: ramEstimate };
}

export function autoPurchase(ns: NS, budgetFraction: number) {
    if (budgetFraction > 1 || budgetFraction <= 0) {
        throw RangeError("Fraction should be between 0.0 and 1.0");
    }

    const spendingBudgetFlat = ns.getServerMoneyAvailable("home") * budgetFraction;

    // Buy mode: loop, re-running the best+buy with whatever budget is left.
    let remainingBudget = spendingBudgetFlat;
    let totalCost = 0;
    let totalRam = 0;
    let round = 0;

    while (remainingBudget > 0) {
        const offer = getBestValue(ns, remainingBudget);
        if (!offer || offer.cost > remainingBudget) {
            break;
        }

        round++;
        const success = offer.purchase();
        if (!success) {
            ns.tprint(
                `ERROR Purchase failed for [${offer.type}] ` +
                    `${ns.format.money(offer.cost)} (+${ns.format.ram(offer.ramGain)}). Stopping.`,
            );
            return;
        }
        remainingBudget -= offer.cost;
        totalCost += offer.cost;
        totalRam += offer.ramGain;
        ns.tprint(
            `INFO Purchased: [${offer.type}] for ` +
                `${ns.format.money(offer.cost)} (+${ns.format.ram(offer.ramGain)})`,
        );

        if (!offer.cost || offer.cost < 1000) {
            // Safety: nothing was spent this round -> avoid an infinite loop.
            throw Error("Unexpected purchase option of cost=" + offer.cost);
        }
    }

    if (round === 0) {
        ns.tprint("No upgrades fit the budget.");
        return;
    }

    ns.tprint(
        `SUCCESS Done. Spent ${ns.format.money(totalCost)} across ${round} round(s), ` +
            `gained +${ns.format.ram(totalRam)} RAM. Remaining budget: ${ns.format.money(remainingBudget)}.`,
    );
}
