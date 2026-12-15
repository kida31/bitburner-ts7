import { NS } from "@ns";
import { SCRIPT_NAME as HOME_READ_SCRIPT } from "./homeread";
import { SCRIPT_NAME as HOME_WRITE_SCRIPT } from "./homewrite";
import { getPort } from "../communication/ports";
import { type homeWrite } from "./homewrite";

export type DBContent = { [key: string]: any };
type HomeWriteReturnType = ReturnType<typeof homeWrite>;

export function loadDb(ns: NS): DBContent {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }
    const content = ns.read(DB_SOURCE_FILE);
    return JSON.parse(content);
}

export async function loadDbRemote(ns: NS): Promise<DBContent> {
    const pid = ns.exec(HOME_READ_SCRIPT, "home");
    if (pid === 0) {
        throw Error("PID=0");
    }
    const data = await getPort<DBContent>(ns, pid);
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
    const response = await getPort<HomeWriteReturnType>(ns, pid);
    if (response) {
        return;
    } else {
        throw Error("Could not write key=value remotely.");
    }
}
