import { NS, ScriptArg } from "@ns";
import { scanAll } from "../globalutils";
import { s } from "../globalutils/validation";
import { getPidPort, setPidPort } from "./ports";

export async function runCode(ns: NS, code: string) {

}

export async function runScript(ns: NS, script: string, ...args: ScriptArg[]) {
    ns.run(script,)
}

export async function main(ns: NS): Promise<void> {
    const s = scanAll(ns);
}

type NSFunc<T> = (ns: NS) => Promise<T>

export async function runAndWriteToPort<T>(ns: NS, nsFunction: NSFunc<T>): Promise<void> {
    const res = await nsFunction(ns);
    setPidPort(ns, res);
}

// export async function runAndReturn<T>(ns: NS, script: string, ...args: ScriptArg[]): Promise<T> {
//     const pid = ns.run(script, 1, ...args)
//     const res = await getPidPort(ns);
// }