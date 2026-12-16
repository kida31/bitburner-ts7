import { NS } from "@ns";
import {
    initStorage,
    getStorageLocal,
    setStorageLocal,
    getValue,
    removeValue,
    DB_SOURCE_FILE,
} from "./storage";

import { HOME_READ_SCRIPT, HOME_WRITE_SCRIPT, HOME_WRITEFULL_SCRIPT } from "../script-paths";

const WORKER_SCRIPT = "lib/storage/storage.remote.test.js";
const REMOTE_SERVER = "phantasy";

function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error(message);
}

function equal(actual: unknown, expected: unknown, message: string): void {
    assert(
        JSON.stringify(actual) === JSON.stringify(expected),
        `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
}

export async function main(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR: Run this test from home.");
        return;
    }

    const prefix = `__DB_E2E_${Date.now()}`;
    const key1 = `${prefix}_key1`;
    const key2 = `${prefix}_key2`;
    const key3 = `${prefix}_key3`;

    const results: { name: string; passed: boolean; error?: string }[] = [];

    async function test(name: string, callback: () => Promise<void>): Promise<void> {
        try {
            await callback();
            results.push({ name, passed: true });
        } catch (error) {
            results.push({
                name,
                passed: false,
                error: String(error),
            });
        }
    }

    function report(): void {
        ns.tprint("");
        ns.tprint("========== DATABASE E2E ==========");

        for (const result of results) {
            ns.tprint(`${result.passed ? "PASS" : "FAIL"}: ${result.name}`);
            if (result.error) ns.tprint(`  ${result.error}`);
        }

        const passed = results.filter((r) => r.passed).length;
        const failed = results.length - passed;

        ns.tprint("----------------------------------");
        ns.tprint(`PASSED: ${passed}`);
        ns.tprint(`FAILED: ${failed}`);
        ns.tprint(`TOTAL:  ${results.length}`);
        ns.tprint("==================================");
    }

    // Ensure database exists.
    if (!ns.fileExists(DB_SOURCE_FILE)) {
        initStorage(ns);
    }

    // Ensure worker and communication scripts are available remotely.
    const scripts = [WORKER_SCRIPT, HOME_READ_SCRIPT, HOME_WRITE_SCRIPT, HOME_WRITEFULL_SCRIPT];

    let workerStarted = false;

    try {
        await test("Remote server has root access", async () => {
            assert(ns.hasRootAccess(REMOTE_SERVER), `No root access to ${REMOTE_SERVER}`);
        });

        await test("Copy communication scripts", async () => {
            for (const script of scripts) {
                assert(ns.fileExists(script), `Missing local script: ${script}`);

                assert(ns.scp(script, REMOTE_SERVER, "home"), `Could not copy ${script}`);
            }
        });

        await test("Initialize test data locally", async () => {
            const db = getStorageLocal(ns);

            db[key1] = "initial";
            db[key2] = 123;
            db[key3] = { nested: true, values: [1, 2, 3] };

            setStorageLocal(ns, db);
        });

        await test("Local database read", async () => {
            equal(await getValue(ns, key1), "initial", "Local read");
            equal(await getValue(ns, key2), 123, "Local number read");
            equal(
                await getValue(ns, key3),
                { nested: true, values: [1, 2, 3] },
                "Local object read",
            );
        });

        await test("Remote worker execution", async () => {
            const pid = ns.exec(WORKER_SCRIPT, REMOTE_SERVER, 1, key1, key2, key3);
            ns.ui.openTail(pid);

            assert(pid !== 0, "Could not start remote worker");
            workerStarted = true;

            while (ns.isRunning(pid, REMOTE_SERVER)) {
                await ns.sleep(100);
            }

            // Worker communicates its final status through a port write.
            const pH = ns.port.getHandle(pid);
            assert(!pH.isEmpty(), "Worker did not produce a result file");

            const result = pH.read();

            assert(result.length > 0, "Worker result is empty");

            const parsed = JSON.parse(result);

            assert(parsed.success, parsed.error ?? "Remote worker failed");
        });

        await test("Verify remote writes on home", async () => {
            equal(await getValue(ns, key1), "updated remotely", "Remote string update");

            equal(await getValue(ns, key2), 456, "Remote number update");

            equal(await getValue(ns, key3), undefined, "Remote deletion");
        });

        await test("Remote write persists across reads", async () => {
            equal(await getValue(ns, key1), "updated remotely", "Persistent remote value");
        });

        await test("Local deletion after remote operations", async () => {
            const value = await removeValue<string>(ns, key1);

            equal(value, "updated remotely", "Removed value");

            equal(await getValue(ns, key1), undefined, "Deleted key");
        });
    } finally {
        // Clean up only our own test keys.
        try {
            const db = getStorageLocal(ns);

            delete db[key1];
            delete db[key2];
            delete db[key3];

            setStorageLocal(ns, db);
        } catch (error) {
            ns.tprint(`WARNING: Cleanup failed: ${String(error)}`);
        }

        ns.rm(`${prefix}_result.json`, "home");

        if (workerStarted) {
            ns.tprint("Remote worker execution completed.");
        }

        report();
    }
}
