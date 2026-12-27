import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import {
    AUDIT_PORT,
    initPortStorage,
    PortStorage,
    STORAGE_PORT,
    StorageObject,
    WritePayload,
} from "../lib/portstorage";
import { load as loadHomeStorage, persist as persistHomeStorage } from "/lib/homestorage";
import { getPortValue, getPortValueNext } from "/lib/communication/ports";
import { Cheese } from "/lib/cheese";
import { CHEESE_BB_KEYS } from "/bb";
import { DotEnv } from "/lib/dotenv";
import { CHEESE_ENV_KEYS } from "/env";
import { clearNsCache } from "../lib/nscache";

export async function startPortStorage(ns: NS) {
    if (ns.getHostname() !== "home") {
        throw Error("Must not execute this outside of home.");
    }

    await singleInstance(ns, "force", { ignoreArgs: true });

    if (initPortStorage(ns, loadHomeStorage(ns))) {
        clearNsCache(ns); // Cached values can depend on BitNode multipliers.
        ns.tprint("SUCCESS PortStorage is ready");
    }
    updateKeys(ns);

    function getTimestampBlock() {
        return `${new Date().toISOString()}  `;
    }

    while (true) {
        // --- AWAIT READ ---
        ns.print("DEBUG\t", getTimestampBlock(), "Waiting for next write...");

        // meta is written second, so we await for that and synchronously read value
        const meta = await getPortValueNext<WritePayload>(ns, AUDIT_PORT);
        const value = getPortValue<StorageObject>(ns, STORAGE_PORT);

        ns.print("LOG\t", getTimestampBlock(), meta);
        if (!value) {
            ns.print("ERROR\t", "PortStorage is empty. Unexpected Error");
            throw Error("PortStorage is empty. Unexpected Error");
        }

        // --- DO WRITE ---
        persistHomeStorage(ns, value); // Flush to file
        updateKeys(ns);

        ns.print("INFO\t", getTimestampBlock(), "Synced storage file");
        ns.ui.setTailTitle("PortStorage - Last Update: " + getTimestampBlock());
    }
}

export async function main(ns: NS): Promise<void> {
    await startPortStorage(ns);
}

function updateKeys(ns: NS) {
    Cheese.setValue(CHEESE_ENV_KEYS, Object.keys(DotEnv.all(ns))); // update keys for cheese
    Cheese.setValue(CHEESE_BB_KEYS, Object.keys(PortStorage.all(ns)));
}
