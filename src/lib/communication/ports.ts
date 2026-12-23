import { NS, Port } from "@ns";
import { planGW } from "../hacking/batch";

const PORT_NULL_VALUE = "NULL PORT DATA";

export function setPortValue<T>(ns: NS, portNumber: number, value: T): void {
    const port = ns.port.getHandle(portNumber);
    port.clear();
    // ns.tprint("Write@", portNumber);
    port.write(value);
    // ns.tprint("Write-Readback@", portNumber, " data=", port.peek());
}

export function getPortValue<T>(ns: NS, portNumber: number): T | undefined {
    const port = ns.port.getHandle(portNumber);
    const value = port.peek();
    // ns.tprint("Peeked@", portNumber, " data=", value);
    return value === PORT_NULL_VALUE ? undefined : value;
}

export const getPortValueNext: <T>(ns: NS, portNumber: number) => Promise<T> = getPortNext;

/** Deprecated. Use getPortValueNext */
export async function getPortNext<T>(ns: NS, portNumber: number): Promise<T> {
    const port = ns.port.getHandle(portNumber);
    await port.nextWrite();
    const value: T = port.peek();
    if (value === PORT_NULL_VALUE) {
        throw Error("port was NULL PORT DATA on next write");
    }
    // ns.tprint("Peeked@", portNumber, " data=", value);
    return value;
}

type PortWaitResult<T = unknown> = Readonly<{
    isEmpty: boolean; // whether the port is empty. (to differentiate between intentional "undefined" and automatic undefined)
    hasChanged: boolean; // Whether the result is different from the initial value
    value: T | undefined; // the value
}>;

type PortWaitOptions = {
    timeoutMs?: number;
    pollIntervalMs?: number;
    equality?: (previous: unknown, current: unknown) => boolean; // default: serialization via json.stringify
    onNoChange?: "return" | "error";
    onEmpty?: "return" | "error";
};

const PORT_WAIT_OPTIONS_DEFAULT: Required<PortWaitOptions> = {
    timeoutMs: 3000,
    pollIntervalMs: 50,
    equality: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    onNoChange: "return",
    onEmpty: "return",
} as const;

/** Waits for port to change value. Returns value even if no change detected.
 * timeout is not a guarantee. Time out may be delayed due to system or uneven intervals
 * Default equality check stringification since port by default does its own serialization. Unreliable. Adjust as needed.
 */
export async function waitForPortValueChange<T = unknown>(
    ns: NS,
    portNumber: number,
    options?: PortWaitOptions,
): Promise<PortWaitResult<T>> {
    const { timeoutMs, pollIntervalMs, equality, onNoChange, onEmpty } = {
        ...PORT_WAIT_OPTIONS_DEFAULT,
        ...options,
    };
    assertTrue(
        Number.isFinite(timeoutMs) && timeoutMs > 0,
        "timeoutMs cannot be zero or negative.",
    );
    assertTrue(
        Number.isFinite(pollIntervalMs) && pollIntervalMs > 0,
        "poll intervall cannot be zero or negative.",
    );
    assertTrue(pollIntervalMs <= timeoutMs, "poll intervall cannot be greater than timeout time");
    assertTrue(
        Number.isInteger(portNumber) && portNumber >= 0,
        "port number must be non-negative integer",
    );

    const handle = ns.port.getHandle(portNumber);
    const initialIsEmpty = handle.isEmpty();
    const initialValue = initialIsEmpty ? undefined : handle.peek();
    const startTime = performance.now();

    while (performance.now() - startTime < timeoutMs) {
        await ns.sleep(pollIntervalMs);
        const isEmpty = handle.isEmpty();
        const curValue = isEmpty ? undefined : handle.peek();
        const hasChanged = initialIsEmpty !== isEmpty || !equality(curValue, initialValue);

        if (hasChanged) {
            if (isEmpty && onEmpty === "error")
                throw Error(`empty port error portId=${portNumber}`);

            return {
                value: curValue,
                isEmpty,
                hasChanged: true,
            };
        }
    }

    const isEmpty = handle.isEmpty();
    const value = isEmpty ? undefined : handle.peek();

    if (isEmpty && onEmpty === "error") throw Error(`empty port error portId=${portNumber}`);
    if (!isEmpty && onNoChange === "error")
        throw Error(`Port ${portNumber} did not change within ${timeoutMs}ms.`);

    return {
        value: value,
        isEmpty,
        hasChanged: false,
    };
}

function assertTrue(b: boolean, msg: string) {
    if (!b) {
        throw Error(msg);
    }
}

export const setPidPortValue: <T>(ns: NS, value: T) => void = setPidPort;

/** Deprecated. Use getPortValueNext */
export function setPidPort<T>(ns: NS, value: T): void {
    setPortValue(ns, ns.pid, value);
}
