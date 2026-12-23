// B-807: most people have a photo months in, so the copies read as a company people use (user 2026-12-21: "surely we're not
// planning to demo the whole demo with just initials"). Stock portraits (randomuser.me, user's pick) downloaded once into
// demo-presets/.work/faces/{men,women}/<n>.jpg; the cast's are picked by hand, everyone else takes the next unused face
// of their gender, no face twice, so about 60% of the company has one and the rest keep initials. Karim's is the picture
// he adds on stage (walkthrough/Karim Belhadj.jpg). Each person uploads their own, through the product; people who can't
// sign in (an open invitation) are skipped. Running it again uploads the same faces.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as, BASE } from "./client.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const FACES = path.join(here, ".work", "faces");

const WOMEN = new Set("Amel Ameni Aminata Amira Ana Arij Asma Chaima Clara Dorra Elena Emna Eya Farah Faten Fatma Ghada Hela Hiba Houda Imen Ines Khouloud Lamia Lina Mariem Marwa Meriem Molka Nadia Nesrine Nour Olfa Ons Rania Rihab Rym Sabrine Salma Samar Sana Sarra Siwar Sonia Sophie Syrine Takwa Wiem Yasmine Yosra".split(" "));
// Hand-picked, by employee number: the cast and the leaders the camera lands on.
const CAST = {
  "TMS-001": "men/13", "TMS-002": "women/26", "TMS-003": "men/21", "TMS-004": "women/53", "TMS-005": "men/20",
  "TMS-006": "men/14", "TMS-007": "men/24", "TMS-008": "women/14", "TMS-017": "women/4", "TMS-018": "men/1",
  "TMS-019": "men/46", "TMS-020": "women/40", "TMS-021": "women/63", "TMS-022": "men/7", "TMS-023": "women/43",
  "TMS-024": "men/11", "TMS-027": "women/19", "TMS-031": "men/35",
};
// People Home shows (Around's next weeks, the praise) the first pool ran out before: a second set (i.pravatar.cc, the
// usable ones of its 70; 65 is a public figure, never use it).
const BY_NAME = { "Daniel Okafor": "men/16", "Aminata Diallo": "women/36",
  "Nesrine Rekik": "more/5", "Sonia Ben Hadj": "more/26", "Yosra Ben Mbarek": "more/32", "Faten Guizani": "more/36",
  "Faten Hammami": "more/44", "Sana Ouni": "more/45", "Haythem Ben Amor": "more/13", "Oussama Ben Ali": "more/8",
  "Haythem Ellouze": "more/18", "Yassine Ben Salah": "more/51", "Yassine Masmoudi": "more/53", "Wael Chebbi": "more/59",
  "Moez Ghozzi": "more/60", "Anouar Daoud": "more/14" };
// Faces left out of the pool: novelty shots, black and white, and the set's repeats.
const SKIP = { men: [0, 2, 3, 5, 6, 12, 15, 17, 19, 23, 25, 27, 34, 40, 42, 45, 52, 57, 60, 63, 66, 67, 68, 70, 76, 77, 84, 86, 87, 93],
  women: [5, 6, 7, 9, 16, 18, 21, 22, 28, 34, 35, 38, 47, 50, 57, 93, 99] };

export async function applyFaces(employees, log, only = null) {
  const taken = new Set([...Object.values(CAST), ...Object.values(BY_NAME)]);
  const pool = Object.fromEntries(["men", "women"].map((g) => [g,
    Array.from({ length: 100 }, (_, i) => i).filter((i) => !SKIP[g].includes(i) && !taken.has(`${g}/${i}`)).map((i) => `${g}/${i}`)]));
  // Spread who has a face across teams: a fixed shuffle, not the roster's order.
  const order = Object.entries(employees).sort(([a], [b]) => hash(a) - hash(b));
  let added = 0, skipped = 0;
  for (const [number, person] of order) {
    if (only && !only.includes(person.name)) { if (!CAST[number] && !BY_NAME[person.name]) pool[WOMEN.has(person.name.split(" ")[0]) ? "women" : "men"].shift(); continue; }
    const gender = WOMEN.has(person.name.split(" ")[0]) ? "women" : "men";
    const face = CAST[number] ?? BY_NAME[person.name] ?? pool[gender].shift();
    if (!face) continue;
    const file = number === "TMS-005" ? path.join(here, ".work", "walkthrough", "Karim Belhadj.jpg") : path.join(FACES, `${face}.jpg`);
    const session = as(person.email);
    try { await session.auth(); } catch { skipped++; continue; }
    const photo = new Blob([await fs.readFile(file)], { type: "image/jpeg" });
    const upload = async () => {
      const form = new FormData();
      form.append("file", photo, "photo.jpg");
      return fetch(`${BASE}/api/corehr/employees/people/${`E-${person.id.replaceAll("-", "").toUpperCase()}`}/photo`,
        { method: "POST", headers: { Authorization: `Bearer ${await session.auth()}` }, body: form });
    };
    let response = await upload();
    // A role that just changed hands revokes the session, as in `Session.call`: sign in again, once.
    if (response.status === 401) { session.token = null; response = await upload(); }
    if (!response.ok) throw new Error(`photo for ${person.name}: ${response.status} ${(await response.text()).slice(0, 200)}`);
    added++;
  }
  log(`faces: ${added} people have a photo, ${skipped} can't sign in yet`);
}

function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
