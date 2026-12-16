import { NS } from "@ns";
import { scanAll } from "../globalutils";
import { calcScoreLevelWeighted, calcScoreWIP, calcSimpleScore } from "../hacking/targeting";

export class ServerManager {
    static list(ns: NS) {
        return Array.from(scanAll(ns))
            .map(hostname => ns.getServer(hostname));
    }

    static listTargets(ns: NS) {
        return this.list(ns)
            .filter(srv => !!srv.moneyMax && !!srv.moneyAvailable && calcSimpleScore(ns, srv.hostname) > 0)
            .filter(srv => srv.moneyMax)
            .map(srv => ({
                hostname: srv.hostname,
                moneyMax: srv.moneyMax,
                "money%": srv.moneyAvailable!/srv.moneyMax!,

                score1: calcSimpleScore(ns, srv.hostname),
                score2: calcScoreLevelWeighted(ns, srv.hostname),
                "score3-0.1": calcScoreWIP(ns, 0.1, srv.hostname),
                "score3-0.2": calcScoreWIP(ns, 0.2, srv.hostname),
                "score3-0.4": calcScoreWIP(ns, 0.4, srv.hostname),
            }));
    }
}