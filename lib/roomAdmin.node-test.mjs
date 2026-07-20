/**
 * Real-path tests for shipped roomAdmin helpers (issue #27).
 * Run: node lib/roomAdmin.node-test.mjs
 */
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(__dirname, "roomAdmin.ts"), "utf8");

// Strip TS for node
let code = src
  .replace(/export type[\s\S]*?;\n\n/g, "")
  .replace(/: string \| null \| undefined/g, "")
  .replace(/: RoomAdminFields \| null \| undefined/g, "")
  .replace(/: MembershipRole \| null \| undefined/g, "")
  .replace(/: boolean/g, "")
  .replace(/export function/g, "function");
code += "\nmodule.exports = { isRoomAdmin, canManageAdmins };\n";

const out = path.join(__dirname, "_roomAdmin.cjs");
fs.writeFileSync(out, code);
const { isRoomAdmin, canManageAdmins } = createRequire(import.meta.url)(out);

function assert(c, m) {
  if (!c) throw new Error(m);
  console.log("  ok", m);
}

const room = { adminId: "creator-1" };
assert(isRoomAdmin("creator-1", room, { role: "USER" }) === true, "creator admin");
assert(isRoomAdmin("user-2", room, { role: "ADMIN" }) === true, "membership ADMIN");
assert(isRoomAdmin("user-2", room, { role: "USER" }) === false, "plain USER");
assert(isRoomAdmin(null, room, { role: "ADMIN" }) === false, "null user");
assert(canManageAdmins("creator-1", room) === true, "creator manages");
assert(canManageAdmins("user-2", room) === false, "member cannot manage");

fs.unlinkSync(out);
console.log("roomAdmin: 6 passed");
