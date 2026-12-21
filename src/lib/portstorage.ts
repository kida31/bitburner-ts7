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
export function loadNamespace(namespace: string, create: boolean = true) {
    function _loadObj(ns: NS) {
        const obj = PortStorage.get<Record<string, unknown>>(ns, namespace);
        if (obj !== undefined) return obj;

        if (!create) throw Error("Namespace does not exist");

        const newObj: Record<string, unknown> = {};
        PortStorage.set(ns, namespace, newObj);
        return newObj;
    }
    function _saveObj(ns: NS, obj: Record<string, unknown>) {
        return PortStorage.set(ns, namespace, obj);
    }

    function get<T>(ns: NS, key: string): T | undefined {
        return _loadObj(ns)[key] as T;
    }

    function set<T>(ns: NS, key: string, value: T) {
        const obj = _loadObj(ns);
        obj[key] = value;
        _saveObj(ns, obj);
    }

    function remove(ns: NS, key: string) {
        const obj = _loadObj(ns);
        delete obj[key];
        _saveObj(ns, obj);
    }

    function all<T>(ns: NS) {
        return _loadObj(ns);
    }

    return {
        get,
        set,
        remove,
        all,
    };
}
