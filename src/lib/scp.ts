import { NS } from "@ns";

function tryScp(ns:NS, ...args: Parameters<NS["scp"]>): ReturnType<NS["scp"]> {
    const [files, destination, source] = args;
    for (const f of files) {
        if (!ns.fileExists(f, source)) {
            
        }

        if(ns.fileExists(f, destination)) {
            if (ns.read(f)) {

            }
        }
    }
    return false;
}