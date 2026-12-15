import { NS } from "@ns";
import { NSDatabase } from "./lib/db";

export async function main(ns: NS): Promise<void> {
  const db = await new NSDatabase(ns).load();
  ns.tprint(db.get("Hello"));
}
