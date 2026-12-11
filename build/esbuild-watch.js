const esbuild = require("esbuild");
const fg = require("fast-glob");

async function main() {
  const entryPoints = await fg("src/**/*.{ts,tsx}", {
    ignore: ["src/**/*.d.ts"],
  });

  const ctx = await esbuild.context({
    entryPoints,
    outdir: "dist",
    bundle: true,
    platform: "browser",
    format: "esm",
    target: "es2020",
    sourcemap: true,
    logLevel: "info",
  });

  await ctx.watch();
  console.log("esbuild watching for changes...");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
