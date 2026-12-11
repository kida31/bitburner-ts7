
import { NS } from "@ns";

type PurchaseOption = {
    cost: number;
    value: number;
    purchase: () => boolean;
    description: string;
};

function calcOptions(ns: NS): PurchaseOption[] {
    const RAM_OPTIONS = [2, 4, 8, 16, 32, 64];
    const currentBudget = ns.getServerMoneyAvailable("home");
    const ownedServers = ns.cloud.getServerNames().map(name => ns.getServer(name));

    const upgradeOptions: PurchaseOption[] = ownedServers.map(server => {
        const newRam = server.maxRam * 2;
        const cost = ns.cloud.getServerUpgradeCost(server.hostname, newRam);

        return {
            cost,
            value: server.maxRam / cost,
            purchase: () => ns.cloud.upgradeServer(server.hostname, newRam),
            description: `Upgrading ${server.hostname} ${server.maxRam} -> ${newRam} (${cost}$)`,
        };
    });

    const purchaseOptions: PurchaseOption[] = RAM_OPTIONS.map(ram => {
        const cost = ns.cloud.getServerCost(ram);

        return {
            cost,
            value: ram / cost,
            purchase: () => !!ns.cloud.purchaseServer("srv", ram),
            description: `Purchasing Server ${ram}GB (${cost}$)`,
        };
    });

    return [...upgradeOptions, ...purchaseOptions]
        .filter(option => option.cost < currentBudget)
        .toSorted((a, b) => a.value - b.value);
}

export function expandServers(ns: NS): void {
    ns.disableLog("ALL");

    let options = calcOptions(ns);

    // Keep purchasing/upgrading while affordable options remain.
    while (options.length > 0) {
        options.forEach((option, index) => {
            print(ns, `${index + 1}. `, option.description); // Printing all options first
        });

        const bestOption = options[0];
        const success = bestOption.purchase();

        print(
            ns,
            `INFO [${success ? "Success" : "Failed"}] ${bestOption.description}`,
        );

        options = calcOptions(ns);
    }

    print(ns, "Ran out of options/money lol");
}

export async function main(ns: NS): Promise<void> {
    defaultPrint = ns.tprint;
    expandServers(ns);
}

// Thin wrapper to allow switching between tprint and print.
let defaultPrint: NS["print"] | undefined;

function print(ns: NS, ...args: Parameters<NS["print"]>): void {
    (defaultPrint ?? ns.print)(...args);
}
