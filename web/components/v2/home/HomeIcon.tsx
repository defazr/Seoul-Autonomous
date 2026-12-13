const paths = {
  wayfinding: <><path d="M10 21V3m0 2h8l3 3-3 3h-8m0 2H5l-3 3 3 3h5"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 6.5V12l4 2.5"/></>,
  full: <path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></>,
  reset: <><path d="M4 10a8 8 0 1 1 .5 6M4 4v6h6"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  platform: <><path d="M7 21V4h10v9H7m0-6h10M4 21h6"/><path d="M10 10h4"/></>,
  network: <><circle cx="5" cy="5" r="2.1"/><circle cx="19" cy="6" r="2.1"/><circle cx="7" cy="19" r="2.1"/><path d="M5 7v4l3 3h5l4-4V8M7 17v-3"/></>,
  fleet: <><rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 7h14M5 13h14M7 20v1m10-1v1M8 16h1m6 0h1"/></>,
  hubs: <><circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="20" r="2"/><path d="m7 7 3 3m7-3-3 3m-2 5v3"/></>,
  autonomous: <><path d="M4 19v-7l2-6h12l2 6v7M4 12h16M7 19v2m10-2v2M4 18h16M7 15h2m6 0h2"/></>,
  airport: <path d="m3 14 7-3 5-8c.8-1 2.9 0 2.4 1.3L15 11l5 4v2l-6-2-2 5 2 1v1l-4-1-3-2v-1l3-.2 1-4-8 2z"/>,
  guide: <><path d="M3 5h5c2 0 3.5.7 4 2 .5-1.3 2-2 4-2h5v14h-5c-2 0-3.5.5-4 2-.5-1.5-2-2-4-2H3zM12 7v14"/></>,
  updates: <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  external: <path d="M6 18 18 6M6 6h12v12"/>,
  expand: <path d="m6 9 6 6 6-6"/>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
  locate: <><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1" fill="currentColor"/></>,
} as const;

export function HomeIcon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
