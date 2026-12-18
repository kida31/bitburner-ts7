const esbuild = require("esbuild");
const fg = require("fast-glob");
const chokidar = require("chokidar");
const fs = require("node:fs");
const path = require("node:path");

// Re-glob every build so added and deleted files are picked up without a restart.
async function build() {
    const entryPoints = await fg("src/**/*.{ts,tsx}", {
        ignore: ["src/**/*.d.ts", "src/lib/react.ts"],
    });

    let result;
    try {
        result = await esbuild.build({
            entryPoints,
            outdir: "dist",
            bundle: true,
            platform: "browser",
            format: "esm",
            target: "es2020",
            sourcemap: true,
            logLevel: "info",
            write: false,
            // TanStack imports react directly; use the game's copy on window.
            alias: {
                react: path.resolve(__dirname, "../build/react-shim.cjs"),
            },
            define: { "process.env.NODE_ENV": '"production"' },
            // Bitburner charges 25 GB for each window/document identifier, including in bundled libraries.
            plugins: [{
                name: "dom-ram",
                setup(build) {
                    build.onLoad({ filter: /@tanstack.*table-core.*index\.(mjs|js)$/ }, async (args) => {
                        const contents = (await fs.promises.readFile(args.path, "utf8"))
                            .replaceAll("typeof document !== 'undefined' ? document : null", 'globalThis["document"]')
                            .replaceAll("window.addEventListener", "globalThis.addEventListener")
                            .replaceAll("window.removeEventListener", "globalThis.removeEventListener");
                        return { contents, loader: "js" };
                    });
                },
            }],
        });
    } catch {
        // Failed build leaves dist untouched: esbuild deletes outputs on error, which filesync would mirror as deletes in game.
        return;
    }
    
    const written = new Set();
    for (const file of result.outputFiles) {
        fs.mkdirSync(path.dirname(file.path), { recursive: true });
        fs.writeFileSync(file.path, file.contents);
        written.add(path.resolve(file.path));
    }

    // Remove outputs of deleted sources; filesync mirrors the delete in-game.
    for (const file of await fg("dist/**/*.{js,map}")) {
        if (!written.has(path.resolve(file))) {
            await fs.promises.unlink(file);
            console.log(`${file.replace(/\\/g, "/")} deleted`);
        }
    }
}

// Serialize builds so overlapping file events can't interleave writes.
let chain = Promise.resolve();
const queue = () => (chain = chain.then(build));

queue();
chokidar.watch("src", { ignoreInitial: true }).on("all", queue);
console.log("esbuild watching for changes...");
