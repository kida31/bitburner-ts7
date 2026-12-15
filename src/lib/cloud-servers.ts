
import { NS } from "@ns";

type CloudUpgradeOption = {
    type: "purchase" | "upgrade",
    cost: number;
    ramGain: number;
    value: number; // ram per dollar
    purchase: () => boolean;
};

const DEFAULT_CLOUD_SERVER_NAME = "cld";
const DEFAULT_RAM_FOR_PURCHASE = 16;

export function renameAll(ns: NS, baseName: string) {
    let i: number = 0;
    ns.cloud.getServerNames().forEach(n => {
        for (; i < 100; i++) {
            if (ns.cloud.renameServer(n, `${baseName}-${i}`)) {
                break;
            }
        }
    });
}

function calcOptions(ns: NS): CloudUpgradeOption[] {
    const ownedServers = ns.cloud.getServerNames().map(name => ns.getServer(name));

    const options: CloudUpgradeOption[] = ownedServers.map(server => {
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
            type: "purchase"
        });
    }

    return options.sort((a, b) => a.cost - b.cost);
}

// Upgrades available sorted by best value, then highest cost. Purchasing options win over upgrade options.
function sortedUpgradeOptions(arr: CloudUpgradeOption[], budget: number = -1): CloudUpgradeOption[] {
    const options = arr
        .filter(o => budget < 0 || o.cost <= budget)
        .sort((a, b) => {
            if (b.value !== a.value) return b.value - a.value;      // 1) best value
            if (b.cost !== a.cost) return b.cost - a.cost;          // 2) highest cost
            return (a.type === "purchase" ? 0 : 1)
                - (b.type === "purchase" ? 0 : 1);                  // 3) purchase > upgrade
        });

    return options;
}

function getUpgradeBundle(ns: NS, budget: number): CloudUpgradeOption[] {

    const options = sortedUpgradeOptions(calcOptions(ns), budget);
    const bundle: CloudUpgradeOption[] = [];
    let remaining = budget;

    for (const option of options) {
        // Keep the total strictly under budget, matching getBestUpgrades' `cost < budget`.
        if (option.cost < remaining) {
            bundle.push(option);
            remaining -= option.cost;
        }
    }

    return bundle;
}

export async function main(ns: NS): Promise<void> {
    const {
        dry, d
    } = ns.flags([
        ['dry', false],
        ['d', false],
    ])
    const budgetFraction = typeof ns.args[0] === 'number' ? ns.args[0] : 1;
    const dryRun: boolean = Boolean(dry || d);

    if (budgetFraction > 1 || budgetFraction <= 0) {
        throw RangeError("Fraction should be between 0.0 and 1.0");
    }

    const spendingBudgetFlat = ns.getServerMoneyAvailable("home") * budgetFraction;

    if (dryRun) {
        const example = getBestValue(spendingBudgetFlat);
        if (!example) {
            ns.tprint("No upgrades fit the budget.");
            return;
        }
        const Q_UNIT = 2; // Quantized to convenient RAM
        const ramPerMoney = example.ramGain / example.cost;
        const ramEstimate = Math.floor(ramPerMoney * spendingBudgetFlat / Q_UNIT) * Q_UNIT;
        const costEstimate = Math.ceil(ramEstimate / ramPerMoney);
        ns.tprint(`INFO [Dry Run] Estimate: +${ns.format.ram(ramEstimate)} for ${ns.format.money(costEstimate)}.`)
        return;
    }

    // Buy mode: loop, re-running the best+buy with whatever budget is left.
    let remainingBudget = spendingBudgetFlat;
    let totalCost = 0;
    let totalRam = 0;
    let round = 0;

    while (remainingBudget > 0) {
        const offer = getBestValue(remainingBudget);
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

        if (!offer.cost || offer.cost < 1_000) {
            // Safety: nothing was spent this round -> avoid an infinite loop.
            throw Error("Unexpected purchase option of cost=" + offer.cost)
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

    function getBestValue(budget: number): CloudUpgradeOption | undefined {
        return sortedUpgradeOptions(calcOptions(ns), budget)[0];
    }
}