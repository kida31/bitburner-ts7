import { NS } from "@ns";

type ReturnPayload<T> = {
    value: T,
    description?: string,
}

const PORT_NULL_VALUE = "NULL PORT DATA";

export function setPort<T>(ns: NS, portNumber: number, value: T): void {
    const port = ns.port.getHandle(portNumber);
    port.clear();
    // ns.tprint("Write@", portNumber);
    port.write(value);
    // ns.tprint("Write-Readback@", portNumber, " data=", port.peek());
}

export function getPort<T>(ns: NS, portNumber: number): T | undefined {
    const port = ns.port.getHandle(portNumber);
    const value = port.peek();
    // ns.tprint("Peeked@", portNumber, " data=", value);
    return value === PORT_NULL_VALUE ? undefined : value;
}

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

export async function getPortAny<T>(ns: NS, portNumber: number): Promise<T> {
    const current = getPort<T>(ns, portNumber);
    if (current !== undefined) {
        return current;
    }
    return await getPortNext(ns, portNumber);
}

export function setPidPort<T>(ns: NS, value: T): void {
    setPort(ns, ns.pid, value);
}

const BB_PATH: string = ".bbbb.json";
const BB_PUBLISH_PORT: number = 1;
const BB_INBOX_PORT: number = 2;

export async function startBlackboard(ns: NS): Promise<void> {
    if (ns.getHostname() !== "home") {
        ns.tprint("ERROR Start this script on home");
        ns.exit();
    }

    if (!ns.fileExists(BB_PATH, "home")) {
        ns.tprint("INFO Creating new file...")
        ns.write(BB_PATH, JSON.stringify({}));
    }

    const publishHandle = ns.port.getHandle(BB_PUBLISH_PORT);
    const inboxHandle = ns.port.getHandle(BB_INBOX_PORT);

    // initial value
    const bb = JSON.parse(ns.read(BB_PATH));
    publishHandle.clear();
    publishHandle.write(bb);
    ns.tprint("INFO Loaded last state into memory.");

    ns.tprint("INFO Publishing on port", BB_PUBLISH_PORT);
    ns.tprint("INFO Inbox on port ", BB_INBOX_PORT);
    while (true) {
        while (!inboxHandle.isEmpty()) {
            const { key, value } = inboxHandle.read();
            ns.print("INFO Incoming: ", key, value)
            // Update
            bb[key] = value;
            ns.write(BB_PATH, JSON.stringify(bb), "w");
            ns.print("INFO Backed up. File ", BB_PATH)

            publishHandle.clear(); // Clear cache, should only contain latest
            publishHandle.write(bb);
            ns.print("INFO Published. Port ", BB_PUBLISH_PORT);

            const readback = publishHandle.peek();
            ns.print("WARN readback:", readback);
        }
        await inboxHandle.nextWrite();
    }
}

export function writeValue<T>(ns: NS, key: string, value: T): void {
    const port = ns.port.getHandle(BB_INBOX_PORT);
    port.write({ key, value });
}

export function getValue<T>(ns: NS, key: string): T {
    const port = ns.port.getHandle(BB_PUBLISH_PORT);
    return port.peek()[key];
}