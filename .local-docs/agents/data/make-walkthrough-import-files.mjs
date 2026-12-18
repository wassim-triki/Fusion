// B-566 (act 1 of the demo, from B-331/B-350): the company's workbook as its HR would export it from the spreadsheet they
// run on: one .xlsx with two sheets, "Headcount" (Emp ID, Surname, First name, Work email, Job title, Dept, Reports to,
// Office, Joined, Gross salary, Status) and "Org structure" (Code, Unit, Parent, Level). Their own headers, not Fusion's,
// units by name, managers by full name, dates as dd/mm/yyyy text. What the import has to work out: their own unit levels
// (Company, Division, Dept, Team), a salary column to leave out, three people who have left ("Left"), four people
// with no office, one with no start date, and "Structural Eng." beside "Structural Engineer". The people are the
// presets' company (demo-company.json), so act 1 brings in the company the other acts run on. Emails use the given
// domain, so the HR administrator's row is the account they activated. Also writes the company's logo (the PNG Open a
// company takes). Writes no application data.
// Run: node .local-docs/agents/data/make-walkthrough-import-files.mjs <company email domain> [rehearsal label]
//      A label (e.g. R1) names the files "TMS Consult R1 …", writes them to walkthrough/<label>/ and gives the logo its own
//      colour, so a rehearsal company stands apart from the copies on Platform.
//      e.g. act1-202611271530.tms-consult.test   → data/demo-presets/.work/walkthrough/
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { organization, roster } from "./demo-presets/foundation.mjs";
import { COMPANY } from "./demo-presets/company-data.mjs";
import { workbook } from "./demo-presets/xlsx.mjs";
import { companyMark } from "./demo-presets/company.mjs";

const domain = process.argv[2];
if (!domain) throw new Error(`Give the company's email domain, e.g. act1-202611261530.${COMPANY.domain}`);
const here = path.dirname(fileURLToPath(import.meta.url));
const label = process.argv[3];
const name = label ? `${COMPANY.name} ${label}` : COMPANY.name;
const REHEARSAL_COLOR = "#0F766E";
const OUT = path.join(here, "demo-presets", ".work", "walkthrough", ...(label ? [label] : []));
await fs.mkdir(OUT, { recursive: true });

const today = new Date().toISOString().slice(0, 10);
const people = roster(domain, today);
const { rows: units } = organization();
const unitName = new Map(units.map(([, code, name]) => [code, name]));
const level = { Organization: "Company", "Business Unit": "Division", Department: "Dept", Team: "Team" };
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const byIndex = new Map(people.map((p) => [p.index, p]));

// The quirks fall on people outside the story's cast, so every act's people read clean.
const plain = people.filter((p) => !p.role && p.index > 30);
const noSite = new Set([plain[17], plain[64], plain[121], plain[180]].map((p) => p.index));
const noStart = plain[95].index;
const shortTitle = people.filter((p) => p.title === "Structural Engineer" && !p.role).at(-1).index;

const headcount = people.map((p) => [
  p.employeeNumber, p.lastName.toUpperCase(), p.firstName, p.email, p.index === shortTitle ? "Structural Eng." : p.title,
  unitName.get(p.organization), p.managerIndex ? byIndex.get(p.managerIndex).name : "", noSite.has(p.index) ? "" : p.location,
  p.index === noStart ? "" : dmy(p.startDate), String(1400 + ((p.index * 137) % 5200)), "Active",
]);
const code = COMPANY.code;
const left = [
  [`${code}-301`, "KHADHRAOUI", "Mehdi", `mehdi.khadhraoui@${domain}`, "Site Engineer", "Site Supervision, North", byIndex.get(16).name, "Sousse", "03/02/2019", "2350", "Left"],
  [`${code}-302`, "BEN NASR", "Ichraf", `ichraf.bennasr@${domain}`, "BIM Modeller", "BIM Modelling", byIndex.get(10).name, "Tunis", "11/09/2021", "1900", "Left"],
  [`${code}-303`, "LAHIANI", "Sami", `sami.lahiani@${domain}`, "Accountant", "Finance and Accounting", byIndex.get(17).name, "Tunis", "21/06/2017", "2100", "Left"],
];

const file = path.join(OUT, `${name} - Headcount ${today.slice(0, 4)}.xlsx`);
await fs.writeFile(file, workbook([
  ["Headcount", [["Emp ID", "Surname", "First name", "Work email", "Job title", "Dept", "Reports to", "Office", "Joined", "Gross salary (TND)", "Status"], ...headcount, ...left]],
  ["Org structure", [["Code", "Unit", "Parent", "Level"], ...units.map(([, unit, name, type, parent]) => [unit, name, parent, level[type]])]],
]));
await fs.writeFile(path.join(OUT, `${name} logo.png`), companyMark(label ? REHEARSAL_COLOR : undefined));
console.log(`${headcount.length + left.length} rows (${left.length} left), ${units.length} units → ${file}`);
for (const p of people.filter((x) => x.role)) console.log(`  ${p.role.padEnd(9)} ${p.name} · ${p.title} · ${p.email}`);
