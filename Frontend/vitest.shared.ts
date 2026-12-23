/**
 * Libraries the design system loads that are made of hundreds or thousands of small files (the icon set alone is over
 * 12,000). Every test file starts clean and opened them all again, about 20 seconds each time. Vitest bundles each one
 * into a single file the first time and keeps it in node_modules/.vite. React stays outside, so there is only one React.
 */
const HEAVY = [
  "@hugeicons/core-free-icons",
  "react-day-picker",
  "react-day-picker/locale",
  "radix-ui",
  "@base-ui/react",
  "@xyflow/react",
  "recharts",
  "dagre",
];

/** A laptop with the app open has room for a few test files at a time, not one per processor; CI keeps Vitest's own count. */
const MAX_WORKERS = process.env.CI ? undefined : 3;

/** `via` names the package that owns these libraries, when it isn't the one under test. */
export const fastTests = (via?: string) => ({
  maxWorkers: MAX_WORKERS,
  // Walking a whole screen takes 4 seconds alone and longer beside others; five was too tight.
  testTimeout: 15_000,
  deps: {
    optimizer: {
      client: {
        enabled: true,
        include: HEAVY.map((name) => (via ? `${via} > ${name}` : name)),
        exclude: ["react", "react-dom"],
      },
    },
  },
});
