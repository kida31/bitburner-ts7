import { NS } from "@ns";
import { DBContent, initDb, loadDb, loadDbRemote, writeDbValue, writeDbValueRemote } from "./operations";

export * from "./operations";

export class NSDatabase {
    ns: NS;
    _data: DBContent | undefined;

    constructor(ns: NS) {
        this.ns = ns;
    }

    init(): NSDatabase {
        initDb(this.ns);
        return this;
    }

    async load(): Promise<NSDatabase> {
        if (this.ns.getHostname() === "home") {
            this._data = loadDb(this.ns);
        } else {
            this._data = await loadDbRemote(this.ns);
        }
        return this;
    }

    // Beware: Reads may be stale
    get<T>(key: string): T {
        if (!this._data) {
            throw Error("Data undefined or not loaded");
        }
        return this._data[key]
    }

    async set<T>(key: string, value: T): Promise<void> {
        if (this.ns.getHostname() === "home") {
            writeDbValue(this.ns, key, value);
        } else {
            await writeDbValueRemote(this.ns, key, value);
        }
    }
}