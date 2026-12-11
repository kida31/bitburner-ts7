import { NS } from "@ns";
import { writePort } from "/lib/portcom";

export async function main(ns: NS): Promise<void> {
  const target = ns.args[0] as string;
  const response = await ns.hack(target);
  writePort(ns, response);
  return;
}
