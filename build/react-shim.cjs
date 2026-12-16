// The game exposes its own React on window; bundling another copy breaks hooks.
module.exports = window.React;
