/**
 * Provides a port-based storage service that synchronizes shared in-memory
 * storage with the persistent database file (DB_SOURCE_FILE).
 *
 * Must run on home. Initializes the storage port from the database file and
 * continuously listens for updates from other scripts, persisting changes
 * to disk and logging write operations with their source metadata.
 */
import { NS } from "@ns";
import { getStorageLocal, initStorage, setStorageLocal, StorageObject } from "../storage";
import { getPortValue, getPortValueNext, setPortValue } from "./ports";

const STORAGE_PORT = 1;
const AUDIT_PORT = 2;

type WritePayload = {
    key: string;
    value: any;
    source: {
        hostname: string;
        pid: number;
        scriptName: string;
        msg?: string;
    };
};

export const PortStorage = {
    get<T>(ns: NS, key: string) {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to call startPortStorage.");
        }
        return st[key] as T;
    },
    set<T>(ns: NS, key: string, value: T) {
        const st = getPortValue<StorageObject>(ns, STORAGE_PORT);
        if (!st) {
            throw Error("StoragePort is not available. Make sure to call startPortStorage.");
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
            throw Error("StoragePort is not available. Make sure to call startPortStorage.");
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
};

export async function startPortStorage(ns: NS) {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }

    initStorage(ns);

    const st = getStorageLocal(ns);
    setPortValue(ns, STORAGE_PORT, st);
    ns.tprint("SUCCESS PortStorage is ready");
    function getTimestampBlock() {
        return `${new Date().toISOString()}  `;
    }
    while (true) {
        ns.print("DEBUG\t", getTimestampBlock(), "Waiting for next write...");
        const value = await getPortValueNext<StorageObject>(ns, STORAGE_PORT);
        const meta = getPortValue<WritePayload>(ns, AUDIT_PORT);
        ns.print("LOG\t", getTimestampBlock(), meta);
        if (!value) {
            ns.print("ERROR\t", "PortStorage is empty. Unexpected Error");
            throw Error("PortStorage is empty. Unexpected Error");
        }
        setStorageLocal(ns, value);
        ns.print("INFO\t", getTimestampBlock(), "Synced storage file");
        ns.ui.setTailTitle("PortStorage - Last Update: " + getTimestampBlock());
    }
}
