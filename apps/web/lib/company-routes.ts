// Keep existing route boundaries; only Performance and its Sales subtree are added.
export function isPerformanceSalesRoute(pathname: string) {
  return pathname === '/hubs/performance' || pathname === '/hubs/performance/sales' || pathname.startsWith('/hubs/performance/sales/');
}
export function supportsAllCompanies(pathname: string) {
  return pathname === '/projects' || pathname === '/hubs/operations' || isPerformanceSalesRoute(pathname);
}
