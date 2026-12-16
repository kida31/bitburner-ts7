import { NS } from "@ns";
import { ProcessInfoPlus, psAll } from "../globalutils";


export class ProcessManager {
    static list(ns: NS, hostname = "ALL"): ProcessInfoPlus[] {
        const ps = psAll(ns);
        if (hostname !== "ALL") {
            return ps.filter(p => p.hostname === "hostname");
        }
        return ps;
    }

    static kill(ns: NS, pidOrDelegate: number | ((p: ProcessInfoPlus) => boolean)): ProcessInfoPlus[] {
        const ps = this
            .list(ns)
            .filter(pip => typeof pidOrDelegate === "number" ? pip.pid === pidOrDelegate : pidOrDelegate(pip))
        const deletedPs = ps.filter(p => ns.kill(p.pid));
        return deletedPs
    }
}