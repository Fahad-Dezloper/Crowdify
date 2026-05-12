import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { roomId, targetUserId, action } = body;

  if (!roomId || !targetUserId || !["promote", "demote"].includes(action)) {
    return NextResponse.json({ error: "roomId, targetUserId, and action (promote|demote) required" }, { status: 400 });
  }

  const currentUser = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!currentUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Check if current user is admin of this room
  const room = await prismaClient.room.findUnique({ where: { id: roomId } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const isCurrentUserAdmin =
    currentUser.id === room.adminId ||
    !!(await prismaClient.roomUser.findFirst({
      where: { userId: currentUser.id, roomId, role: "ADMIN" },
    }));

  if (!isCurrentUserAdmin) {
    return NextResponse.json({ error: "Only admins can manage roles" }, { status: 403 });
  }

  // Cannot demote the room creator
  if (action === "demote" && targetUserId === room.adminId) {
    return NextResponse.json({ error: "Cannot demote the room creator" }, { status: 403 });
  }

  const targetRoomUser = await prismaClient.roomUser.findFirst({
    where: { userId: targetUserId, roomId },
  });

  if (!targetRoomUser) {
    return NextResponse.json({ error: "User is not in this room" }, { status: 404 });
  }

  const newRole = action === "promote" ? "ADMIN" : "USER";
  await prismaClient.roomUser.update({
    where: { id: targetRoomUser.id },
    data: { role: newRole },
  });

  return NextResponse.json({ message: `User ${action}d to ${newRole}`, userId: targetUserId, role: newRole });
}
