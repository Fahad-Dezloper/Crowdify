/**
 * Multi-admin helpers for Crowdify rooms (issue #27).
 *
 * A user is a room admin if they are the room creator (`room.adminId`)
 * OR they have a RoomUser membership with role ADMIN.
 */

export type RoomAdminFields = {
  adminId: string;
};

export type MembershipRole = {
  role: string;
};

/**
 * Returns true when the user may perform admin actions in the room.
 */
export function isRoomAdmin(
  userId: string | null | undefined,
  room: RoomAdminFields | null | undefined,
  membership: MembershipRole | null | undefined,
): boolean {
  if (!userId || !room) return false;
  if (userId === room.adminId) return true;
  return membership?.role === "ADMIN";
}

/**
 * Whether the actor may promote/demote other members.
 * Only the original room creator (adminId) can change admin roster.
 */
export function canManageAdmins(
  actorId: string | null | undefined,
  room: RoomAdminFields | null | undefined,
): boolean {
  if (!actorId || !room) return false;
  return actorId === room.adminId;
}
