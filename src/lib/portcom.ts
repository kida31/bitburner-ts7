import { NS } from "@ns";

type ReturnPayload<T> = {
    value: T,
    description?: string,
}

export function writePort<T>(ns: NS, value: T, description?: string, meta?: object): boolean {
    const port = ns.port.getHandle(ns.pid);
    const payload: ReturnPayload<T> = {
        value,
        description,
        ...meta,
    }
    return port.tryWrite(payload);
}

type ExecArgs = Parameters<NS["exec"]>;

export async function awaitPort<T>(ns: NS, pid: number): Promise<ReturnPayload<T>> {
    const port = ns.port.getHandle(pid);
    await port.nextWrite();
    return port.read() as ReturnPayload<T>;
}

export async function execAwaitPort<T>(ns: NS, ...args: ExecArgs): Promise<ReturnPayload<T>> {
    const pid = ns.exec(...args);
    return awaitPort(ns, pid);
}

export async function promiseAll(ns: NS, pids: number[]): Promise<any[]> {
    const results = [];
    for (const pid of pids) {
        const port = ns.port.getHandle(pid);
        await port.nextWrite();
        results.push(port.read());
    }
    return results;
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