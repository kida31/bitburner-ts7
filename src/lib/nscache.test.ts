import { NS } from "@ns";
import { assertTrue } from "./assertions";
import { clearNsCache, nscache } from "./nscache";

export async function main(ns: NS): Promise<void> {
    const NULL_PORT_DATA = "NULL PORT DATA";
    const ports = new Map<number, unknown>([[1, {}]]);
    let ram = 1.6;
    let realCalls = 0;
    let maxMoney = 0;
    let favor = 150;
    let scriptRam = 1.7;
    const files: Record<string, string> = { "foo.js": "v1" };

    const fakeNs = {
        pid: 1,
        self: () => ({ server: "home" }),
        getScriptName: () => ns.self().filename,
        tprint: () => {},
        read: (file: string) => files[file] ?? "",
        ramOverride(next?: number) {
            if (next === undefined) return ram;
            if (next > ram) ram = Math.round(next * 100) / 100;
            return ram;
        },
        getFunctionRamCost: () => 0.1,
        getServerMaxMoney: (host?: string) => {
            if (host === "toString") throw Error(`Invalid host: ${host}`);
            realCalls++;
            return maxMoney;
        },
        getFavorToDonate: () => {
            realCalls++;
            return favor;
        },
        getScriptRam: () => {
            realCalls++;
            return scriptRam;
        },
        port: {
            getHandle(portNumber: number) {
                return {
                    clear: () => ports.delete(portNumber),
                    write: (value: unknown) => ports.set(portNumber, value),
                    peek: () => (ports.has(portNumber) ? ports.get(portNumber) : NULL_PORT_DATA),
                };
            },
        },
    } as unknown as NS;

    const cache = nscache(fakeNs);

    assertTrue(
        cache.getServerMaxMoney("n00dles") === 0,
        "First server lookup should miss and return 0.",
    );
    assertTrue(realCalls === 1, "First server lookup should call the real function.");
    assertTrue(ram === 1.7, "First miss should reserve RAM once.");
    maxMoney = 50;
    assertTrue(cache.getServerMaxMoney("n00dles") === 0, "Cached zero should be a hit.");
    assertTrue(realCalls === 1, "Cached zero should not call the real function again.");
    assertTrue(ram === 1.7, "Cache hit should not reserve RAM again.");

    let threw = false;
    try {
        cache.getServerMaxMoney("toString");
    } catch (error) {
        threw = error instanceof Error && /Invalid host/.test(error.message);
    }
    assertTrue(threw, "Invalid host named toString should throw, not hit the cache.");

    assertTrue(cache.getFavorToDonate() === 150, "Favor lookup should miss.");
    favor = 200;
    assertTrue(cache.getFavorToDonate() === 150, "Favor lookup should hit.");
    clearNsCache(fakeNs);
    assertTrue(cache.getFavorToDonate() === 200, "Cleared cache should miss and return new favor.");

    assertTrue(cache.getScriptRam("foo.js") === 1.7, "Script RAM lookup should miss.");
    scriptRam = 2;
    assertTrue(cache.getScriptRam("foo.js") === 1.7, "Same script text should hit.");
    files["foo.js"] = "v2";
    assertTrue(cache.getScriptRam("foo.js") === 2, "Changed script text should miss.");
    scriptRam = 3;
    assertTrue(
        cache.getScriptRam("foo.js", "other") === 3,
        "Remote host lookup should bypass cache.",
    );
    scriptRam = 4;
    assertTrue(
        cache.getScriptRam("foo.js", "other") === 4,
        "Remote host lookup should stay uncached.",
    );

    ns.tprint("SUCCESS nscache checks passed");
}
