// --- essentials
export const HEALTH_CHECK_SCRIPT = "autostart/health-check.js";
export const STORAGE_SYNC_SCRIPT = "autostart/sync-storage.js";

// --- others
export const WEAKEN_SCRIPT = "scripts/weaken.js";
export const HACK_SCRIPT = "scripts/hack.js";
export const GROW_SCRIPT = "scripts/grow.js";

export const HWGW_SCRIPT = "loopbatch.js";
export const SHARE_SCRIPT = "scripts/share.js";

export const LOOPBATCH_SCRIPT = "loopbatch.js";
export const PREPARE_SCRIPT = "prepare.js";

// --- auto start
export const AUTOSTART_SCRIPTS = ["autostart/nukeall.js", STORAGE_SYNC_SCRIPT] as const;

// --- bg processes
export const BG_PS = "scripts/bg.gps.js";
