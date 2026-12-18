import { NS } from "@ns";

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

export const setPidPortValue: <T>(ns: NS, value: T) => void = setPidPort;

/** Deprecated. Use getPortValueNext */
export function setPidPort<T>(ns: NS, value: T): void {
    setPortValue(ns, ns.pid, value);
}
