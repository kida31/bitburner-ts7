import { NS, AutocompleteData, ScriptArg } from "@ns";

const REFRESH_RATE = 1;

interface LogAppOptions {
    getContent: () => Promise<string>;
    getTitle?: () => Promise<string>;
    refreshInterval?: number;
}

export async function runLogApp(
    ns: NS,
    {
        getContent,
        getTitle = async () => "",
        refreshInterval = 1000,
    }: LogAppOptions
): Promise<void> {
    ns.ui.openTail();

    const styles = ns.ui.getStyles();
    ns.ui.setTailFontSize(
        Math.ceil(styles.fontSize * 0.8)
    );

    while (true) {
        try {
            const [title, content] = await Promise.all([
                getTitle(),
                getContent(),
            ]);

            ns.ui.setTailTitle(title);
            ns.clearLog();
            ns.print(content);
        } catch (error) {
            ns.clearLog();
            ns.print(`Error: ${String(error)}`);
        }

        await ns.sleep(refreshInterval);
    }
}

abstract class LogApp {
    refreshRate: number = REFRESH_RATE;
    fontSize: number = 0.8;

    async getTitle(ns: NS): Promise<string> {
        return "";
    }

    abstract getContent(ns: NS): Promise<string>;


    async render(ns: NS) {
        ns.ui.openTail();

        {
            const styles = ns.ui.getStyles();
            const newFSize = Math.ceil(styles.fontSize * this.fontSize);
            ns.ui.setTailFontSize(newFSize)
        }

        while (true) {
            const title = await this.getTitle(ns);
            if (!!title) {
                ns.ui.setTailTitle(title);
            }
            ns.clearLog()
            ns.print(await this.getContent(ns))
            await ns.sleep(1000 / this.refreshRate);
        }
    }
}


type FlagOption = Parameters<NS["flags"]>[0][number];
type Flags = ReturnType<NS["flags"]>;

type Command = {
    description?: string;
    usage?: string;
    options?: FlagOption[];

    commands?: Record<string, Command>;

    autocomplete?: (
        data: AutocompleteData,
        args: string[]
    ) => string[];

    run?: (
        ns: NS,
        args: ScriptArg[],
        flags: Flags
    ) => void | Promise<void>;
};

type CLIConfig = Command & {
    name: string;
    commands: Record<string, Command>;
};

/**
 * Minimal usage:
 * createCLI({
 *   name: "myCommand",
 *   commands: {
 *     ping: {
 *       run: (ns) => ns.tprint("pong!"),
 *     },
 *     "foo-bar": {
 *       run: (ns) => ns.tprint("Hello!"),
 *     },
 *     server: {
 *       commands: {
 *         inspect: {
 *           run: (ns, args) => ns.tprint(args[0]),
 *         },
 *       },
 *     },
 *   },
 * });
 */
export function createCLI(config: CLIConfig) {
    const { name, commands } = config;

    function printOptions(ns: NS, options?: FlagOption[]) {
        if (!options?.length) {
            return;
        }

        ns.tprint("\nOptions:");

        for (const option of options) {
            const [key, value] = option;
            ns.tprint(`  --${key} (default: ${value})`);
        }
    }

    function help(
        ns: NS,
        cmd: Command,
        name: string,
        detailed = false
    ) {
        if (detailed) {
            ns.tprint(name);
            ns.tprint(cmd.description ?? "");
            ns.tprint(`Usage: ${name} ${cmd.usage ?? ""}`);
        } else {
            const usage = cmd.usage ?? (
                cmd.commands
                    ? (cmd.run ? "[options] [command]" : "<command> [options]")
                    : "[options]"
            );
            ns.tprint(`${name} - ${cmd.description ?? ""}`);
            ns.tprint(`Usage: ${name} ${usage}`);
        }

        printOptions(ns, cmd.options);

        if (cmd.commands) {
            ns.tprint("\nCommands:");

            for (const [key, child] of Object.entries(cmd.commands)) {
                ns.tprint(`  ${key.padEnd(12)} ${child.description ?? ""}`);
            }
        }
    }

    async function runCommand(
        ns: NS,
        cmd: Command,
        args: string[],
        name: string
    ): Promise<void> {
        const flags = ns.flags([
            ["help", false],
            ...(cmd.options ?? []),
        ]);

        if (flags.help) {
            help(ns, cmd, name, true);
            return;
        }

        await cmd.run?.(ns, args, flags);
    }

    async function execute(
        ns: NS,
        cmd: Command,
        args: string[],
        name: string
    ): Promise<void> {
        if (!cmd.commands) {
            await runCommand(ns, cmd, args, name);
            return;
        }

        const [command, ...remaining] = args;

        if (!command) {
            if (cmd.run) {
                await runCommand(ns, cmd, args, name);
            } else {
                help(ns, cmd, name);
            }
            return;
        }

        if (command === "help" || command === "--help") {
            help(ns, cmd, name);
            return;
        }

        const child = cmd.commands[command];

        if (child) {
            await execute(ns, child, remaining, `${name} ${command}`);
            return;
        }

        if (cmd.run && command.startsWith("-")) {
            await runCommand(ns, cmd, args, name);
            return;
        }

        ns.tprint(`Unknown command: ${command}`);
        help(ns, cmd, name);
    }

    function autocomplete(
        data: AutocompleteData,
        commands: Record<string, Command>,
        args: string[]
    ): string[] {
        const [command, ...remaining] = args;

        // Complete command names.
        if (!command || args.length === 1) {
            return Object.keys(commands).filter(
                key => key.startsWith(command ?? "")
            );
        }

        const cmd = commands[command];

        if (!cmd) return [];

        // Recurse into nested command groups.
        if (cmd.commands) {
            return autocomplete(data, cmd.commands, remaining);
        }

        return cmd.autocomplete?.(data, remaining) ?? [];
    }

    return {
        async run(ns: NS) {
            await execute(ns, config, ns.args.map(String), name);
        },

        autocomplete(data: AutocompleteData, args: string[]) {
            return autocomplete(data, commands, args);
        },
    };
}
