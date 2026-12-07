export const MOBILE_SIDEBAR_BREAKPOINT = 960;

export function getInitialSidebarOpen(viewportWidth?: number): boolean {
  if (typeof viewportWidth !== 'number' || !Number.isFinite(viewportWidth)) {
    return true;
  }
  return viewportWidth >= MOBILE_SIDEBAR_BREAKPOINT;
}

export function isMobileViewport(viewportWidth?: number): boolean {
  if (typeof viewportWidth !== 'number' || !Number.isFinite(viewportWidth)) {
    return false;
  }
  return viewportWidth < MOBILE_SIDEBAR_BREAKPOINT;
}
