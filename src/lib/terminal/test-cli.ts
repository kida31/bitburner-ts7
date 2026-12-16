
import { NS } from "@ns";
import { createCLI } from "./cli";

const cli = createCLI({
    name: "test",

    commands: {
        ping: {
            run: (ns) => ns.tprint("pong!"),
        },

        server: {
            description: "Server commands",

            commands: {
                inspect: {
                    run: (ns, args) => {
                        ns.tprint(`INSPECT: ${args.join(", ")}`);
                    },
                },

                hack: {
                    options: [
                        ["threads", 1],
                    ],

                    run: (ns, args, flags) => {
                        ns.tprint(`HACK: ${args.join(", ")}`);
                        ns.tprint(`THREADS: ${flags.threads}`);
                    },
                },
            },
        },
    },
});

export async function main(ns: NS) {
    await cli.run(ns);
}
