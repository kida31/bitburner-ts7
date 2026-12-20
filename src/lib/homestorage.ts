/**
 * The only owner of .storage.json. All scripts share one in-memory copy;
 * only home touches the file, through a short-lived helper when called remotely.
 */
import { NS } from "@ns";

export type StorageObject = Record<string, unknown>;
const HOME_STORAGE_FILE = ".store.json";

export function load(ns: NS): StorageObject {
    assertHome(ns);

    if (!ns.fileExists(HOME_STORAGE_FILE)) {
        const empty = {};
        ns.write(HOME_STORAGE_FILE, JSON.stringify(empty, undefined, 2), "w");
        return empty;
    }

    const content = ns.read(HOME_STORAGE_FILE);
    if (!content) throw Error("Storage file is empty.");

    const parsed: unknown = JSON.parse(content);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw Error("Storage file must contain an object.");
    }
    return parsed as StorageObject;
}

export function persist(ns: NS, store: StorageObject): void {
    assertHome(ns);
    ns.write(HOME_STORAGE_FILE, JSON.stringify(store, undefined, 2), "w");
}

function assertHome(ns: NS): void {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
}
