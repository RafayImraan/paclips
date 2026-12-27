export function isLaunchModeEnabled() {
  const configured = process.env.PACLIPS_LAUNCH_MODE;
  if (configured === "true") return true;
  if (configured === "false") return false;
  return process.env.NODE_ENV === "production";
}
