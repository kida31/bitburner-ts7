import { NS } from "@ns";

type ReturnPayload<T> = {
    value: T,
    description?: string,
}

export function setPort<T>(ns: NS, portNumber: number, value: T): void {
    const port = ns.port.getHandle(portNumber);
    port.clear();
    port.write(value);
}

export async function getPort<T>(ns: NS, portNumber: number): Promise<T> {
    const port = ns.port.getHandle(portNumber);
    const value: T = await port.peek();
    return value;
}

export function setPidPort<T>(ns: NS, value: T): void {
    setPort(ns, ns.pid, value);
}

export function getPidPort<T>(ns: NS): Promise<T> {
    return getPort<T>(ns, ns.pid);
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