/**
 * Promote / demote room admins (multi-admin support, issue #27).
 *
 * Only the original room creator (room.adminId) may change the admin roster.
 * Additional admins are stored as RoomUser.role = ADMIN.
 */

import { prismaClient } from "@/app/lib/db";
import { canManageAdmins } from "@/lib/roomAdmin";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

async function getSessionUser() {
  const session = await getServerSession();
  if (!session?.user?.email) return null;
  return prismaClient.user.findFirst({
    where: { email: session.user.email },
  });
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await ctx.params;
  const room = await prismaClient.room.findUnique({ where: { code: roomId } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const admins = await prismaClient.roomUser.findMany({
    where: { roomId: room.id, role: "ADMIN" },
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  });

  return NextResponse.json({
    creatorId: room.adminId,
    admins: admins.map((a) => a.user),
  });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ roomId: string }> },
) {
  const actor = await getSessionUser();
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await ctx.params;
  const room = await prismaClient.room.findUnique({ where: { code: roomId } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (!canManageAdmins(actor.id, room)) {
    return NextResponse.json(
      { error: "Only the room creator can manage admins" },
      { status: 403 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    role?: "ADMIN" | "USER";
  };

  if (!body.userId || !body.role) {
    return NextResponse.json(
      { error: "userId and role (ADMIN|USER) required" },
      { status: 400 },
    );
  }

  if (body.userId === room.adminId && body.role === "USER") {
    return NextResponse.json(
      { error: "Cannot demote the room creator" },
      { status: 400 },
    );
  }

  const membership = await prismaClient.roomUser.upsert({
    where: {
      userId_roomId: { userId: body.userId, roomId: room.id },
    },
    create: {
      userId: body.userId,
      roomId: room.id,
      role: body.role,
    },
    update: {
      role: body.role,
    },
  });

  return NextResponse.json({
    ok: true,
    membership: {
      userId: membership.userId,
      roomId: membership.roomId,
      role: membership.role,
    },
  });
}
