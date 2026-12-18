/**
 * Provides read and write access to the persistent storage database (DB_SOURCE_FILE).
 *
 * When executed on home, operations access the database file directly.
 * When executed on a remote server, operations are delegated to scripts running
 * on home, with results communicated back through ports.
 */
import { NS } from "@ns";
import { HOME_READ_SCRIPT, HOME_WRITEFULL_SCRIPT as LOCAL_WRITE_FULL_SCRIPT } from "../script-paths";
import { HOME_WRITE_SCRIPT } from "../script-paths";
import { getPortNext } from "../communication/ports";
import { type homeWrite } from "../../scripts/localwrite";

export type StorageObject = Record<string, unknown>;
type HomeWriteReturnType = ReturnType<typeof homeWrite>;

export const DB_SOURCE_FILE = ".storage.json";

export function initStorage(ns: NS): boolean {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    if (ns.fileExists(DB_SOURCE_FILE)) {
        ns.tprint("WARNING database file already exists. Did not initialize");
        return false;
    }

    const blank: StorageObject = {};
    ns.write(DB_SOURCE_FILE, JSON.stringify(blank));
    return true;
}

export function getStorageLocal(ns: NS): StorageObject {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    if (!ns.fileExists(DB_SOURCE_FILE)) {
        throw Error("database file does not exists");
    }

    const content = ns.read(DB_SOURCE_FILE);
    if (!content) {
        throw Error("Database file is empty");
    }
    return JSON.parse(content);
}

export function setStorageLocal(ns: NS, data: StorageObject): void {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    const dataStr = JSON.stringify(data, undefined, 2);
    ns.write(DB_SOURCE_FILE, dataStr, "w");
}

export function getValueLocal<T>(ns: NS, key: string): T {
    const db = getStorageLocal(ns);
    return db[key] as T;
}

export function setValueLocal<T>(ns: NS, key: string, value: T): void {
    const db = getStorageLocal(ns);
    db[key] = value;
    setStorageLocal(ns, db);
}

async function getStorageRemote(ns: NS): Promise<StorageObject> {
    if (!ns.fileExists(HOME_READ_SCRIPT, "home")) {
        throw Error("Script does not exist on home.");
    }
    const pid = ns.exec(HOME_READ_SCRIPT, "home");
    // ns.tprint("INFO exec'ed read on pid=", pid);
    if (pid === 0) {
        throw Error("PID=0");
    }
    const data = await getPortNext<StorageObject>(ns, pid);
    // ns.tprint("INFO data on pid=", pid, "data=", data);
    return data;
}

async function setStorageRemote(ns: NS, db: StorageObject): Promise<void> {
    const pid = ns.exec(LOCAL_WRITE_FULL_SCRIPT, "home", 1, JSON.stringify(db));
    if (pid === 0) {
        throw Error("PID=0");
    }
    const response = await getPortNext<HomeWriteReturnType>(ns, pid);
    if (response) {
        return;
    } else {
        throw Error("Could not write key=value remotely.");
    }
}

async function getValueRemote<T>(ns: NS, key: string): Promise<T> {
    const db = await getStorageRemote(ns);
    return db[key] as T;
}

async function setValueRemote<T>(ns: NS, key: string, value: T): Promise<void> {
    const pid = ns.exec(HOME_WRITE_SCRIPT, "home", 1, key, JSON.stringify(value));
    if (pid === 0) {
        throw Error("PID=0");
    }
    const response = await getPortNext<HomeWriteReturnType>(ns, pid);
    if (response) {
        return;
    } else {
        throw Error("Could not write key=value remotely.");
    }
}

export async function getStorage(ns:NS): Promise<StorageObject> {
       if (ns.getHostname() === "home") {
        return getStorageLocal(ns);
    } else {
        return getStorageRemote(ns);
    }
}

export async function getValue<T>(ns: NS, key: string): Promise<T> {
    if (ns.getHostname() === "home") {
        return getValueLocal(ns, key);
    } else {
        return getValueRemote(ns, key);
    }
}

export async function setValue<T>(ns: NS, key: string, value: T): Promise<void> {
    if (ns.getHostname() === "home") {
        return setValueLocal(ns, key, value);
    } else {
        return setValueRemote(ns, key, value);
    }
}

export async function removeValue<T>(ns: NS, key: string): Promise<T> {
    if (ns.getHostname() === "home") {
        const db = getStorageLocal(ns);

        const value = db[key] as T;
        delete db[key];
        setStorageLocal(ns, db);

        return value;
    } else {
        const db = await getStorageRemote(ns);
        const value = db[key] as T;

        delete db[key];
        setStorageRemote(ns, db);

        return value;
    }
}

