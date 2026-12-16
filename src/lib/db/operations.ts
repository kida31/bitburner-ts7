import { NS } from "@ns";
import { HOME_READ_SCRIPT as HOME_READ_SCRIPT } from "../script-paths";
import { HOME_WRITE_SCRIPT as HOME_WRITE_SCRIPT } from "../script-paths";
import { getPortNext } from "../communication/ports";
import { type homeWrite } from "./homewrite";

export type DBContent = { [key: string]: any };
type HomeWriteReturnType = ReturnType<typeof homeWrite>;

export function initDb(ns: NS): boolean {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    if (ns.fileExists(DB_SOURCE_FILE)) {
        ns.tprint("WARNING database file already exists");
        return false;
    }

    const blank: DBContent = {};
    ns.write(DB_SOURCE_FILE, JSON.stringify(blank));
    return true;
}

export function loadDb(ns: NS): DBContent {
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

export async function loadDbRemote(ns: NS): Promise<DBContent> {
    if (!ns.fileExists(HOME_READ_SCRIPT, "home")) {
        throw Error("Script does not exist on home.");
    }
    const pid = ns.exec(HOME_READ_SCRIPT, "home");
    // ns.tprint("INFO exec'ed read on pid=", pid);
    if (pid === 0) {
        throw Error("PID=0");
    }
    const data = await getPortNext<DBContent>(ns, pid);
    // ns.tprint("INFO data on pid=", pid, "data=", data);
    return data;
}

export function writeDb(ns: NS, data: DBContent): void {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    const dataStr = JSON.stringify(data, undefined, 2);
    ns.write(DB_SOURCE_FILE, dataStr, "w");
}

export function writeDbValue(ns: NS, key: string, value: any): void {
    const db = loadDb(ns);
    db[key] = value;
    writeDb(ns, db);
}

export async function writeDbValueRemote(ns: NS, key: string, value: any): Promise<void> {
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
}export const DB_SOURCE_FILE = ".db.json";

