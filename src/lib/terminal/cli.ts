import { NS, AutocompleteData } from "@ns";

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
        args: string[],
        flags: Flags
    ) => void | Promise<void>;
};

type CLIConfig = {
    name: string;
    description?: string;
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
    const { name, description, commands } = config;

    function help(
        ns: NS,
        commands: Record<string, Command>,
        name: string,
        command?: string
    ) {
        if (command) {
            const cmd = commands[command];

            ns.tprint(`${name} ${command}`);
            ns.tprint(cmd.description ?? "");
            ns.tprint(`Usage: ${name} ${command} ${cmd.usage ?? ""}`);

            if (cmd.options?.length) {
                ns.tprint("\nOptions:");

                for (const option of cmd.options) {
                    const [key, value] = option;
                    ns.tprint(`  --${key} (default: ${value})`);
                }
            }

            return;
        }

        ns.tprint(`${name} - ${description ?? ""}`);
        ns.tprint(`Usage: ${name} <command> [options]`);
        ns.tprint("\nCommands:");

        for (const [key, cmd] of Object.entries(commands)) {
            ns.tprint(`  ${key.padEnd(12)} ${cmd.description ?? ""}`);
        }
    }

    async function execute_naive(
        ns: NS,
        commands: Record<string, Command>,
        args: string[],
        name: string
    ): Promise<void> {
        const [command, ...remaining] = args;

        if (!command || command === "--help" || command === "help") {
            help(ns, commands, name);
            return;
        }

        const cmd = commands[command];

        if (!cmd) {
            ns.tprint(`Unknown command: ${command}`);
            help(ns, commands, name);
            return;
        }

        if (cmd.commands) {
            await execute(ns, cmd.commands, remaining, `${name} ${command}`);
            return;
        }

        // Parse only this command's arguments.
        const flags = ns.flags([
            ["help", false],
            ...(cmd.options ?? []),
        ]);

        if (flags.help) {
            help(ns, commands, name, command);
            return;
        }

        if (!cmd.run) {
            ns.tprint(`Command "${command}" has no implementation.`);
            return;
        }

        await cmd.run(ns, flags._.slice(1).map(String), flags);
    }
    async function execute(
        ns: NS,
        commands: Record<string, Command>,
        args: string[],
        name: string
    ): Promise<void> {
        const [command, ...remaining] = args;

        if (!command || command === "--help" || command === "help") {
            help(ns, commands, name);
            return;
        }

        const cmd = commands[command];

        if (!cmd) {
            ns.tprint(`Unknown command: ${command}`);
            help(ns, commands, name);
            return;
        }

        if (cmd.commands) {
            const newNs = { ...ns, args: ns.args.splice(1) };
            await execute(newNs, cmd.commands, remaining, `${name} ${command}`);
            return;
        }

        // Use remaining arguments instead of ns.args.
        const flags = ns.flags([
            ["help", false],
            ...(cmd.options ?? []),
        ]);

        if (flags.help) {
            help(ns, commands, name, command);
            return;
        }

        await cmd.run?.(ns, remaining, flags);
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
            await execute(ns, commands, ns.args.map(String), name);
        },

        autocomplete(data: AutocompleteData, args: string[]) {
            return autocomplete(data, commands, args);
        },
    };
}
