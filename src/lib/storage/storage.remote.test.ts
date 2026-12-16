
import { NS } from "@ns";
import {
    getValue,
    setValue,
    removeValue,
} from "./storage";

export async function main(ns: NS): Promise<void> {
    const [key1, key2, key3] = ns.args.map(String);

    const resultFile = `/__DB_E2E_${key1.split("_").slice(-2).join("_")}_result.json`;

    // The main script should pass the result filename explicitly.
    // This fallback is only for reporting worker failures.
    const reportFile = String(ns.args[3] ?? resultFile);

    try {
        // Verify remote reads.
        const initialString = await getValue<string>(ns, key1);
        const initialNumber = await getValue<number>(ns, key2);
        const initialObject = await getValue(ns, key3);

        if (initialString !== "initial") {
            throw new Error("Initial string read failed");
        }

        if (initialNumber !== 123) {
            throw new Error("Initial number read failed");
        }

        if (
            JSON.stringify(initialObject) !==
            JSON.stringify({ nested: true, values: [1, 2, 3] })
        ) {
            throw new Error("Initial object read failed");
        }

        // Verify remote writes.
        await setValue(ns, key1, "updated remotely");
        await setValue(ns, key2, 456);

        // Verify remote deletion.
        const removed = await removeValue(ns, key3);

        if (
            JSON.stringify(removed) !==
            JSON.stringify({ nested: true, values: [1, 2, 3] })
        ) {
            throw new Error("Remote deletion returned incorrect value");
        }

        const pH = ns.port.getHandle(ns.pid);
        pH.clear();
        pH.write(JSON.stringify({ success: true }))

    } catch (error) {
        // Not doing anything
        ns.write(
            reportFile,
            JSON.stringify({
                success: false,
                error: String(error),
            }),
            "w"
        );
    }
}
