// B-477: what an administrator does when setting the company up, so a preset's setup reads as finished (B-474): the
// company's logo and colour (demo-company.json) and one real role change (the Managers role says what it is for).
// Through the product API as the HR administrator, on the real clock.
import zlib from "node:zlib";
import { COMPANY } from "./company-data.mjs";

const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

/** A 128×128 PNG: the company's colour as a rounded tile with the white letters "TMS". */
export function companyMark(color = COMPANY.color) {
  const size = 128, c = size / 2;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = [0];
    for (let x = 0; x < size; x++) {
      const dx = x - c + 0.5, dy = y - c + 0.5;
      const corner = 26;
      const qx = Math.max(Math.abs(dx) - (c - corner), 0), qy = Math.max(Math.abs(dy) - (c - corner), 0);
      const inTile = Math.hypot(qx, qy) <= corner;
      // TMS in block letters, 7px strokes, 36px tall from y 46, letters 24 wide with 6 between.
      const px = x + 0.5, py = y + 0.5, s = 7, top = 46, bot = 82;
      const box = (x0, y0, x1, y1) => px >= x0 && px <= x1 && py >= y0 && py <= y1;
      const near = (ax, ay, bx, by, w) => {
        const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))) <= w;
      };
      const mid = (top + bot) / 2;
      const T = box(22, top, 46, top + s) || box(30.5, top, 37.5, bot);
      const M = box(52, top, 52 + s, bot) || box(69, top, 76, bot) || near(55.5, top + 3, 64, mid + 4, 3.6) || near(72.5, top + 3, 64, mid + 4, 3.6);
      const S = box(82, top, 106, top + s) || box(82, top, 82 + s, mid) || box(82, mid - s / 2, 106, mid + s / 2) || box(99, mid, 106, bot) || box(82, bot - s, 106, bot);
      const inK = T || M || S;
      const [red, green, blue, alpha] = !inTile ? [0, 0, 0, 0] : inK ? [255, 255, 255, 255] : [...hex(color), 255];
      row.push(red, green, blue, alpha);
    }
    rows.push(Buffer.from(row));
  }
  const chunk = (type, body) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    const typed = Buffer.concat([Buffer.from(type), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(typed));
    return Buffer.concat([length, typed, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function finishCompanySetup(hr, name, log) {
  await hr.put("/api/identity/brand", {
    name, color: COMPANY.color, language: "en", logo: "replace", logoPng: companyMark().toString("base64"), welcomeLine: null,
  });
  const { roles } = await hr.get("/api/identity/core-access/roles");
  const managers = roles.find((r) => !r.isLocked && !r.isAdministrators && /manager/i.test(r.name));
  if (!managers) throw new Error("The Managers role is missing.");
  const detail = await hr.get(`/api/identity/core-access/roles/${managers.id}`);
  const role = detail.role;
  await hr.put(`/api/identity/core-access/roles/${role.id}`, {
    name: role.name, description: `People who lead a team at ${COMPANY.name}: their plans, 1:1s and reviews.`,
    cells: role.cells, holderKind: role.holderKind, conditions: role.conditions,
    chosenUserIds: detail.holders.filter((h) => h.isChosen).map((h) => h.userId),
  }, { headers: { "If-Match": `"${role.version}"` } });
  // A manager's move waits for HR (act 2: Karim proposes, Nadia approves).
  await hr.put("/api/corehr/changes/approvals", { required: ["job", "manager"] });
  // The company opened long ago in every preset's story: HR has closed the opening-day moment on Home (B-514).
  const guidance = await hr.get("/api/identity/guidance");
  await hr.put("/api/identity/guidance", {
    guideHidden: true, toursOff: guidance.toursOff, active: guidance.active,
    tours: Object.fromEntries(Object.entries(guidance.tours).map(([id, mark]) => [id, mark.state])),
  });
  log("company set up: its logo and colour, the Managers role described, job and manager changes approved by HR, the opening moment closed");
}
