import { NS } from "@ns";
import { startBlackboard } from "./lib/portcom";

export async function main(ns: NS): Promise<void> {
  await startBlackboard(ns);
}
