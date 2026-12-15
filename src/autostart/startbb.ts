import { NS } from "@ns";
import { startBlackboard } from "../lib/communication/ports";
import { singleInstance } from "/lib/magic";

export async function main(ns: NS): Promise<void> {
  await singleInstance(ns, "force");
  await startBlackboard(ns);
}
