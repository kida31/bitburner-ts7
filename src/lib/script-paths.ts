// --- essentials
export const PORT_COM_SCRIPT = "autostart/portstorage.js";
export const HEALTH_CHECK_SCRIPT = "autostart/health-check.js";

export const WEAKEN_SCRIPT = "scripts/weaken.js";
export const HACK_SCRIPT = "scripts/hack.js";
export const GROW_SCRIPT = "scripts/grow.js";

export const HWGW_SCRIPT = "loopbatch.js";
export const SHARE_SCRIPT = "scripts/share.js";

export const HOME_READ_SCRIPT = "scripts/localreadfull.js";
export const HOME_WRITE_SCRIPT = "scripts/localwrite.js";
export const HOME_WRITEFULL_SCRIPT = "scripts/localwritefull.js";

export const LOOPBATCH_SCRIPT = "loopbatch.js";
export const PREPARE_SCRIPT = "prepare.js";

// --- auto start
export const AUTOSTART_SCRIPTS = ["autostart/nukeall.js", PORT_COM_SCRIPT, HEALTH_CHECK_SCRIPT] as const;

// --- bg processes
export const BG_PS = "scripts/bg.gps.js";
