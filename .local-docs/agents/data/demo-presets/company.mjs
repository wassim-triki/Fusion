// B-477: what an administrator does when setting the company up, so a preset's setup reads as finished (B-474): a logo
// (Carthage's mark as today's letter tile, so every screen keeps its look; the colour stays Fusion's) and one real role
// change (the Managers role says what it is for). Through the product API as Amira, on the real clock.
import zlib from "node:zlib";

/** A 128×128 PNG: Fusion's yellow tile with a dark "C", the mark the sidebar drew from the company's initial. */
function carthageMark() {
  const size = 128, c = size / 2;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = [0];
    for (let x = 0; x < size; x++) {
      const dx = x - c + 0.5, dy = y - c + 0.5;
      const r = Math.hypot(dx, dy);
      const angle = Math.abs(Math.atan2(dy, dx)) * 180 / Math.PI;
      const corner = 26;
      const qx = Math.max(Math.abs(dx) - (c - corner), 0), qy = Math.max(Math.abs(dy) - (c - corner), 0);
      const inTile = Math.hypot(qx, qy) <= corner;
      const inC = r >= 26 && r <= 40 && angle > 42;
      const [red, green, blue, alpha] = !inTile ? [0, 0, 0, 0] : inC ? [33, 30, 24, 255] : [245, 184, 0, 255];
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

export async function finishCompanySetup(amira, name, log) {
  await amira.put("/api/identity/brand", {
    name, color: null, language: "en", logo: "replace", logoPng: carthageMark().toString("base64"), welcomeLine: null,
  });
  const { roles } = await amira.get("/api/identity/core-access/roles");
  const managers = roles.find((r) => !r.isLocked && !r.isAdministrators && /manager/i.test(r.name));
  if (!managers) throw new Error("The Managers role is missing.");
  const detail = await amira.get(`/api/identity/core-access/roles/${managers.id}`);
  const role = detail.role;
  await amira.put(`/api/identity/core-access/roles/${role.id}`, {
    name: role.name, description: "People who lead a team at Carthage: their plans, 1:1s and reviews.",
    cells: role.cells, holderKind: role.holderKind, conditions: role.conditions,
    chosenUserIds: detail.holders.filter((h) => h.isChosen).map((h) => h.userId),
  }, { headers: { "If-Match": `"${role.version}"` } });
  log("company set up: Carthage's logo, the Managers role described");
}
