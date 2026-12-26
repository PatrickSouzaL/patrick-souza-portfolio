const paths = {
  arrow: "M5 12h14M13 6l6 6-6 6",
  external: "M7 17 17 7M9 7h8v8",
  check: "m5 12.5 4.5 4.5L19 7.5",
  cross: "m7 7 10 10M17 7 7 17",
  chevron: "m6 9.500 6 6 6-6",
  power: "M12 3.500v8M7 6.700a7.500 7.500 0 1 0 10 0",
  dash: "M7 12h10",
  alert: "M12 4 3 19.5h18zM12 10v4.200M12 16.900v.1",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5.500M12 7.600v.1",
  lock: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
  cloud: "M7 18.500a4 4 0 0 1-.6-7.950 5.500 5.500 0 0 1 10.700 1.050A3.500 3.500 0 0 1 17 18.500z",
  disk: "M4 6.500h16v11H4zM4 13.500h16M16.500 15.500h.1",
  files: "M8 4h7l4 4v9.500H8zM15 4v4h4M5 7.500V21h11",
  sweep: "M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5",
  menu: "M4 8.500h16M4 15.500h16",
  terminal: "M3.500 5h17v14h-17zM7.500 9.500l3 2.500-3 2.500M12.500 15h4",
  replay: "M5 12a7 7 0 1 0 2.300-5.200M5 4.500V9h4.500",
  zoom: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500 20 20M10.500 8v5M8 10.500h5",
  browser: "M3.500 5h17v14h-17zM3.500 9.500h17M6.500 7.200h.1M9 7.200h.1",
  panel: "M3.500 5h17v14h-17zM9.500 5v14M12.500 9.500h5M12.500 13h5",
  server: "M4.500 5h15v6h-15zM4.500 13h15v6h-15zM8 8h.1M8 16h.1",
  search: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500 20 20",
  wallet: "M4 7.500h16v11H4zM4 7.500 15.500 4v3.500M16 13h.1",
  shield: "M12 3.500 19 6v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z",
  network: "M9 3.500h6v5H9zM3.500 15.500h6v5h-6zM14.500 15.500h6v5h-6zM12 8.500V12M6.500 15.500V12h11v3.500",
  gauge: "M4 17.500a8 8 0 1 1 16 0M12 17.500l3.500-5",
  memory: "M3.500 8h17v8h-17zM7.500 8v4M11 8v4M14.500 8v4M6 16v2.500M10 16v2.500M14 16v2.500M18 16v2.500",
  rules: "M10 6.500h10M10 12h10M10 17.500h10M4 6.500l1.200 1.200L7.500 5.300M4 12l1.200 1.200 2.300-2.400M4 17.500l1.200 1.200 2.300-2.400",
  layers: "M12 4 3.500 8.500 12 13l8.500-4.500zM3.500 12.500 12 17l8.500-4.500M3.500 16.500 12 21l8.500-4.500",
  orbit: "M4.500 10a8 8 0 0 1 14-2.500M19 3.500v4.500h-4.500M19.500 14a8 8 0 0 1-14 2.500M5 20.500V16h4.500",
  drag: "M3.500 12h17M7.500 8l-4 4 4 4M16.500 8l4 4-4 4",
  pin: "M9 4h6l-1 6.500 3.500 3.500h-11l3.500-3.500zM12 14v6",
  tilt: "M8.500 4.500h7v15h-7zM11.500 16.800h1M4.800 8.200a9 9 0 0 0 0 7.600M19.200 8.200a9 9 0 0 1 0 7.600",
} as const;

export type IconName = keyof typeof paths;

/** Desenho de apoio. O texto ao lado diz sempre a mesma coisa. */
export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
