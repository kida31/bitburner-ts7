import { NS } from "@ns";
import { getPortNext } from "./communication/ports";
import { singleInstance } from "./magic";

const CODE_PLACEHOLDER = 'FUNCTIONCODEPLACEHOLDER' as const;
const FILE_TEMPLATE = `
function setPort(ns, portNumber, value) {
  const port = ns.port.getHandle(portNumber);
  port.clear();
  port.write(value);
}

function setPidPort(ns, value) {
  setPort(ns, ns.pid, value);
}

async function main(ns) {
  if (!setPidPort) {
    throw Error("???");
  }
  setPidPort(ns, ${CODE_PLACEHOLDER} );
}
export {
  main
};` as const;

const TMP_FILE = ".tmp.code.js";

export async function evalCode<T>(ns: NS, code: string): Promise<T> {
  await singleInstance(ns, "force", { ignoreArgs: true });

  const fileName = TMP_FILE;
  const fullCode = FILE_TEMPLATE.replaceAll(CODE_PLACEHOLDER, code);

  ns.write(fileName, fullCode, "w");
  const pid = ns.run(fileName);
  const value = await getPortNext<T>(ns, pid);
  return value;
}

