// The game exposes its own React on window; bundling another copy breaks hooks.
module.exports = globalThis.React; // use window.React; if you want to take the RAM cost
