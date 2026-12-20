/**
 * Provides a port-based storage service that synchronizes shared in-memory
 * storage with the persistent database file (DB_SOURCE_FILE).
 *
 * Must run on home. Initializes the storage port from the database file and
 * continuously listens for updates from other scripts, persisting changes
 * to disk and logging write operations with their source metadata.
 */
import { NS } from "@ns";
import { getPortValue, setPortValue } from "./communication/ports";

export const STORAGE_PORT = 1;
export const AUDIT_PORT = 2;

export type StorageObject = Record<string, unknown>;
export type WritePayload = {
    key: string;
    value: any;
    source: {
        hostname: string;
        pid: number;
        scriptName: string;
        msg?: string;
    };
};

/** An in-memory storage, allowing synchronous communication between scripts. Wraps port write/read to a common name-space. */
export const PortStorage = {
    get<T>(ns: NS, key: string) {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to initialize the storage");
        }
        return st[key] as T;
    },
    set<T>(ns: NS, key: string, value: T) {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to initialize the storage");
        }
        st[key] = value;
        setPortValue(ns, STORAGE_PORT, st);
        setPortValue(ns, AUDIT_PORT, {
            key,
            value,
            source: {
                hostname: ns.getHostname(),
                pid: ns.pid,
                scriptName: ns.getScriptName(),
                msg: "setvalue",
            },
        } satisfies WritePayload);
    },
    remove(ns: NS, key: string) {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to initialize the storage");
        }
        delete st[key];
        setPortValue(ns, STORAGE_PORT, st);
        setPortValue(ns, AUDIT_PORT, {
            key,
            value: undefined,
            source: {
                hostname: ns.getHostname(),
                pid: ns.pid,
                scriptName: ns.getScriptName(),
                msg: "removevalue",
            },
        } satisfies WritePayload);
    },
    all(ns: NS): StorageObject {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to initialize the storage");
        }
        return st;
    },
};

export function initPortStorage(ns: NS, store: StorageObject): boolean {
    if (getPortValue<StorageObject>(ns, STORAGE_PORT)) {
        ns.tprint("INFO Could not initialize. Port storage already exists.");
        return false;
    } else {
        setPortValue(ns, STORAGE_PORT, store);
        ns.tprint("SUCCESS initialized port storage");
        return true;
    }
}
