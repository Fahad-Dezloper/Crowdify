import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

async function getCallerAndRoom(req: NextRequest, roomCode: string) {
  const session = await getServerSession();
  if (!session?.user) return { error: "Unauthorized", status: 401 } as const;

  const user = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });
  if (!user) return { error: "Unauthorized", status: 401 } as const;

  const room = await prismaClient.room.findUnique({ where: { code: roomCode } });
  if (!room) return { error: "Room not found", status: 404 } as const;

  const callerRoomUser = await prismaClient.roomUser.findUnique({
    where: { userId_roomId: { userId: user.id, roomId: room.id } },
  });
  const isAdmin = callerRoomUser?.role === "ADMIN";

  return { user, room, isAdmin };
}

// GET /api/room/[roomId]/admins — list all admins (admin only)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const ctx = await getCallerAndRoom(req, roomId);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  if (!ctx.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const admins = await prismaClient.roomUser.findMany({
      where: { roomId: ctx.room.id, role: "ADMIN" },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
    });
    return NextResponse.json({ admins: admins.map((ru) => ru.user) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// POST /api/room/[roomId]/admins — promote a user to admin by email (admin only)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const ctx = await getCallerAndRoom(req, roomId);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  if (!ctx.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const email: unknown = body?.email;
  if (!email || typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }

  try {
    const target = await prismaClient.user.findUnique({ where: { email: email.trim() } });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const existing = await prismaClient.roomUser.findUnique({
      where: { userId_roomId: { userId: target.id, roomId: ctx.room.id } },
    });
    if (existing?.role === "ADMIN") {
      return NextResponse.json({ error: "User is already an admin" }, { status: 409 });
    }

    await prismaClient.roomUser.upsert({
      where: { userId_roomId: { userId: target.id, roomId: ctx.room.id } },
      update: { role: "ADMIN" },
      create: { userId: target.id, roomId: ctx.room.id, role: "ADMIN" },
    });

    return NextResponse.json({ message: "User promoted to admin" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// DELETE /api/room/[roomId]/admins — demote an admin to user
// - Cannot demote the original room creator (room.adminId)
// - Cannot leave the room with zero admins
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const ctx = await getCallerAndRoom(req, roomId);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  if (!ctx.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const userId: unknown = body?.userId;
  if (!userId || typeof userId !== "string") {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  if (userId === ctx.room.adminId) {
    return NextResponse.json({ error: "Cannot demote the room creator" }, { status: 400 });
  }

  try {
    const existing = await prismaClient.roomUser.findUnique({
      where: { userId_roomId: { userId, roomId: ctx.room.id } },
    });
    if (!existing) {
      return NextResponse.json({ error: "User is not a member of this room" }, { status: 404 });
    }
    if (existing.role !== "ADMIN") {
      return NextResponse.json({ error: "User is not an admin" }, { status: 400 });
    }

    // Ensure at least one admin remains after demotion (atomic transaction to prevent race)
    await prismaClient.$transaction(async (tx) => {
      const adminCount = await tx.roomUser.count({
        where: { roomId: ctx.room.id, role: "ADMIN" },
      });
      if (adminCount <= 1) throw new Error("last_admin");
      await tx.roomUser.update({
        where: { userId_roomId: { userId, roomId: ctx.room.id } },
        data: { role: "USER" },
      });
    });
    return NextResponse.json({ message: "Admin demoted" });
  } catch (err) {
    if (err instanceof Error && err.message === "last_admin") {
      return NextResponse.json({ error: "Cannot remove the last admin" }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
