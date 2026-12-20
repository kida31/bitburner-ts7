import { NS } from "@ns";
import { PortStorage } from "./portstorage";

export function loadNamespace(namespace: string, create: boolean = true) {
    function _loadObj(ns: NS) {
        const obj = PortStorage.get<Record<string, unknown>>(ns, namespace);
        if (obj !== undefined) return obj;

        if (!create) throw Error("Namespace does not exist");

        const newObj: Record<string, unknown> = {};
        PortStorage.set(ns, namespace, newObj);
        return newObj;
    }
    function _saveObj(ns: NS, obj: Record<string, unknown>) {
        return PortStorage.set(ns, namespace, obj);
    }

    function get<T>(ns: NS, key: string): T | undefined {
        return _loadObj(ns)[key] as T;
    }

    function set<T>(ns: NS, key: string, value: T) {
        const obj = _loadObj(ns);
        obj[key] = value;
        _saveObj(ns, obj);
    }

    function remove(ns: NS, key: string) {
        const obj = _loadObj(ns);
        delete obj[key];
        _saveObj(ns, obj);
    }

    function all<T>(ns: NS) {
        return _loadObj(ns);
    }

    return {
        get,
        set,
        remove,
        all,
    };
}

export const DotEnv = loadNamespace("env");
