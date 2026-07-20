import { canManageAdmins, isRoomAdmin } from "./roomAdmin";

describe("roomAdmin multi-admin helpers", () => {
  const room = { adminId: "creator-1" };

  it("treats creator as admin", () => {
    expect(isRoomAdmin("creator-1", room, { role: "USER" })).toBe(true);
  });

  it("treats RoomUser ADMIN as admin", () => {
    expect(isRoomAdmin("user-2", room, { role: "ADMIN" })).toBe(true);
  });

  it("rejects plain USER membership", () => {
    expect(isRoomAdmin("user-2", room, { role: "USER" })).toBe(false);
  });

  it("rejects missing user", () => {
    expect(isRoomAdmin(null, room, { role: "ADMIN" })).toBe(false);
  });

  it("only creator can manage admins", () => {
    expect(canManageAdmins("creator-1", room)).toBe(true);
    expect(canManageAdmins("user-2", room)).toBe(false);
  });
});
