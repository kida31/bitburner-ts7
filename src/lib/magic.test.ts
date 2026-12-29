import { NS } from "@ns";
import { assertTrue } from "./assertions";
import { lazyNS } from "./magic";

export async function main(ns: NS): Promise<void> {
    let ram = 1.6;
    let overrideWorks = true;
    let realCalls = 0;
    const costLookups: string[] = [];
    const costs: Record<string, number> = {
        baseCost: 1.6,
        getServerMaxMoney: 0.1,
        getFavorToDonate: 0.1,
        "stock.getPosition": 0.05,
    };

    const fakeNs = {
        args: ["arg"],
        ramOverride(next?: number) {
            if (next === undefined) return ram;
            if (overrideWorks && next >= 1.6) ram = Math.round(next * 100) / 100;
            return ram;
        },
        getFunctionRamCost(name: string) {
            costLookups.push(name);
            return costs[name] ?? 0;
        },
        getServerMaxMoney: (host?: string) => {
            realCalls++;
            return host === "n00dles" ? 100 : 0;
        },
        getFavorToDonate: () => {
            realCalls++;
            return 150;
        },
        stock: {
            tag: "stock",
            getPosition(symbol: string) {
                realCalls++;
                return `${this.tag}:${symbol}`;
            },
        },
    } as unknown as NS;

    const lazy = lazyNS(fakeNs);
    assertTrue(lazy.args[0] === "arg", "Plain property should pass through.");
    assertTrue(
        ram === 1.6 && costLookups.length === 1,
        "Reading ns should not reserve RAM beyond base cost.",
    );

    const maxMoney = lazy.getServerMaxMoney;
    assertTrue(
        ram === 1.6 && costLookups.length === 1,
        "Reading a function should not reserve RAM.",
    );
    assertTrue(maxMoney("n00dles") === 100, "Wrapped function should return the real result.");
    assertTrue(ram === 1.7, "First call should reserve the function's RAM.");
    assertTrue(maxMoney("other") === 0, "Wrapped function should be callable again.");
    assertTrue(
        ram === 1.7 && costLookups.length === 2,
        "Second call should not reserve RAM again.",
    );

    const stock = lazy.stock as unknown as { tag: string; getPosition(symbol: string): string };
    assertTrue(stock.getPosition("ABC") === "stock:ABC", "Nested function should keep its this.");
    assertTrue(ram === 1.75, "Nested function should reserve its own RAM.");
    assertTrue(costLookups[2] === "stock.getPosition", "Nested cost should use its dotted name.");
    assertTrue(
        stock.tag === "stock" && ram === 1.75,
        "Nested property read should not reserve RAM.",
    );

    const callsBefore = realCalls;
    overrideWorks = false;
    let threw = false;
    try {
        lazy.getFavorToDonate();
    } catch (error) {
        threw = error instanceof Error && /Could not reserve/.test(error.message);
    }
    assertTrue(threw, "Failed RAM reservation should throw.");
    assertTrue(realCalls === callsBefore, "Failed RAM reservation should not call the function.");

    overrideWorks = true;
    ram = 10;
    const slack = lazyNS(fakeNs);
    assertTrue(slack.getServerMaxMoney("n00dles") === 100, "Call should succeed within slack.");
    assertTrue(ram === 10, "Initial reservation slack should not be grown on top.");

    ns.tprint("SUCCESS lazy-ns checks passed");
}
