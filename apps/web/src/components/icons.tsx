type P = { className?: string };
const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};
const I = ({ className = "h-4 w-4", children }: P & { children: React.ReactNode }) => (
  <svg {...base} className={className} aria-hidden="true">{children}</svg>
);

export const IconInbox = (p: P) => (<I {...p}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" /></I>);
export const IconBuilding = (p: P) => (<I {...p}><rect x="4" y="2" width="16" height="20" rx="1" /><path d="M9 22v-4h6v4" /><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" /></I>);
export const IconSearch = (p: P) => (<I {...p}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></I>);
export const IconPlus = (p: P) => (<I {...p}><path d="M12 5v14M5 12h14" /></I>);
export const IconX = (p: P) => (<I {...p}><path d="M18 6 6 18M6 6l12 12" /></I>);
export const IconCheck = (p: P) => (<I {...p}><path d="M20 6 9 17l-5-5" /></I>);
export const IconCheckCircle = (p: P) => (<I {...p}><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></I>);
export const IconAlert = (p: P) => (<I {...p}><path d="m12 3 10 18H2Z" /><path d="M12 10v4M12 17.5h.01" /></I>);
export const IconShield = (p: P) => (<I {...p}><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z" /><path d="m9 11.5 2 2 4-4.5" /></I>);
export const IconSun = (p: P) => (<I {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></I>);
export const IconMoon = (p: P) => (<I {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></I>);
export const IconLogout = (p: P) => (<I {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></I>);
export const IconRefresh = (p: P) => (<I {...p}><path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" /></I>);
export const IconScroll = (p: P) => (<I {...p}><path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2h4" /><path d="M19 17V5a2 2 0 0 0-2-2H4" /></I>);
export const IconMessage = (p: P) => (<I {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" /></I>);
export const IconMic = (p: P) => (<I {...p}><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 19v3" /></I>);
export const IconImage = (p: P) => (<I {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-4.5-4.5L6 21" /></I>);
export const IconType = (p: P) => (<I {...p}><path d="M4 7V4h16v3M12 4v16M9 20h6" /></I>);
export const IconUpload = (p: P) => (<I {...p}><path d="M12 16V4m0 0 4 4m-4-4L8 8" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></I>);
export const IconSend = (p: P) => (<I {...p}><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></I>);
export const IconWrench = (p: P) => (<I {...p}><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z" /></I>);
export const IconSpark = (p: P) => (<I {...p}><path d="M12 3v3m0 12v3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2M3 12h3m12 0h3M5.6 18.4l2.2-2.2m8.4-8.4 2.2-2.2" /><circle cx="12" cy="12" r="3.2" /></I>);
export const IconPhone = (p: P) => (<I {...p}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.25a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9Z" /></I>);
export const IconUser = (p: P) => (<I {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></I>);
export const IconClock = (p: P) => (<I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>);
export const IconChevron = (p: P) => (<I {...p}><path d="m9 6 6 6-6 6" /></I>);
export const IconFile = (p: P) => (<I {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M9 13h6M9 17h6" /></I>);
export const IconBanknote = (p: P) => (<I {...p}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></I>);
export const IconPlot = (p: P) => (<I {...p}><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" /><circle cx="12" cy="10" r="2.6" /></I>);
export const IconDb = (p: P) => (<I {...p}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" /><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" /></I>);
export const IconLayers = (p: P) => (<I {...p}><path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 17l9 5 9-5" /></I>);
export const IconHelp = (p: P) => (<I {...p}><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></I>);
export const IconSpinner = ({ className = "h-4 w-4" }: P) => (
  <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);
