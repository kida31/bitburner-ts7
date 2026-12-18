import { NS } from "@ns";
import { singleInstance } from "/lib/magic";
import { ProcessInfoPlus, psAll } from "/lib/globalutils";
import { setPidPortValue } from "/lib/communication/ports";

export type ProcessInfoExtended = ReturnType<typeof hydratePs>;

export async function main(ns: NS): Promise<void> {
    await singleInstance(ns, "force", { ignoreArgs: true });
    const updateIntervalMs = (ns.args[0] as number) ?? 100;
    const pid = ns.args[1] as string;
    if (pid) {
        ns.atExit(() => {
            // TODO REMOVE
            ns.tprint("INFO Kill pid=", pid);
            ns.kill(pid);
            ns.tprint("(currently not disabled)");
        });
        ns.print("INFO Linked with process pid=", pid);
    }

    while (true) {
        const ps = psAll(ns).map((pi) => hydratePs(ns, pi));
        setPidPortValue(ns, ps);
        await ns.sleep(updateIntervalMs);
    }
}

function hydratePs(ns: NS, pi: ProcessInfoPlus) {
    return {
        ...pi,
        income: ns.getScriptIncome(pi.filename, pi.hostname, ...pi.args),
        ram: ns.getScriptRam(pi.filename, pi.hostname) * pi.threads,
        expGain: ns.getScriptExpGain(pi.filename, pi.hostname, ...pi.args),
    };
}
