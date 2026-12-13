
import { NS } from "@ns";
import { asTable } from "./terminal/pretty";

type CloudUpgradeOption = {
    type: "purchase" | "upgrade",
    cost: number;
    ramGain: number;
    value: number;
    purchase: () => boolean;
};

const DEFAULT_CLOUD_SERVER_NAME = "cld";
const DEFAULT_RAM_FOR_PURCHASE = 8;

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

function getBestUpgrades(ns: NS, budget: number): CloudUpgradeOption[] {
    const preferNew = (a: CloudUpgradeOption, b: CloudUpgradeOption) => (a.type === "purchase" ? 0 : 1) - (b.type === "purchase" ? 0 : 1);
    const options = calcOptions(ns)
        .filter(o => budget < 0 || o.cost < budget)
        .sort((a, b) => b.cost - a.cost)
        .sort((a, b) => b.value - a.value)
        .sort(preferNew);

    // ns.tprint("WARN ", ns.format.money(budget), "\n", asTable(options.map(o => ({...o, cost: ns.format.money(o.cost)}))));
    return options;
}

function getUpgradeBundle(ns: NS, budget: number): CloudUpgradeOption[] {
    const options = getBestUpgrades(ns, budget);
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
    const data = ns.flags([
        ['fraction', 0.0],
        ['f', 0.0],
        ['yes', false],
        ['y', false],
    ])

    const doBuy: boolean = data.yes || data.y;

    const budgetPc = Math.max(data.fraction, data.f, 0.1);
    if (budgetPc > 1 || budgetPc <= 0) {
        throw RangeError("Fraction should be between 0.0 and 1.0");
    }

    const budget = ns.getServerMoneyAvailable("home") * budgetPc;
    const bundle = getUpgradeBundle(ns, budget);

    if (bundle.length === 0) {
        ns.tprint("No upgrades fit the budget.");
        return;
    }

    const totalCost = bundle.reduce((sum, o) => sum + o.cost, 0);
    const totalRam = bundle.reduce((sum, o) => sum + o.ramGain, 0);

    ns.tprint("INFO\n",
        asTable(bundle.map(b => ({ ...b, cost: ns.format.money(b.cost) }))),
        `Total cost: ${ns.format.money(totalCost)}\n`,
        `Total RAM gain: +${totalRam}GB\n`,
        "Purchase all? (run with --yes or -y to buy).")

    if (!doBuy) {
        return;
    }

    for (const offer of bundle) {
        const success = offer.purchase();

        if (!success) {
            ns.tprint(
                `ERROR Purchase failed for [${offer.type}] ` +
                `${ns.format.money(offer.cost)} (+${offer.ramGain}GB). Stopping.`,
            );
            return;
        }

        ns.tprint(
            `INFO Purchased: [${offer.type}] for ` +
            `$${ns.format.money(offer.cost)} (+${offer.ramGain}GB)`,
        );
    }
}