import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/room/[roomId]/admins
 * Returns all room members with their roles.
 * Only accessible by the room owner.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await getServerSession();

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!currentUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { roomId } = await params;

  const room = await prismaClient.room.findUnique({
    where: { code: roomId },
  });

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  // Verify the requester is the owner
  const requesterRoomUser = await prismaClient.roomUser.findUnique({
    where: {
      userId_roomId: {
        userId: currentUser.id,
        roomId: room.id,
      },
    },
  });

  if (!requesterRoomUser || requesterRoomUser.role !== "OWNER") {
    return NextResponse.json(
      { error: "Only the room owner can view the admin panel" },
      { status: 403 }
    );
  }

  // Fetch all room members with user details
  const roomUsers = await prismaClient.roomUser.findMany({
    where: { roomId: room.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
    },
    orderBy: [
      { role: "asc" }, // OWNER first, then ADMIN, then USER
    ],
  });

  return NextResponse.json({ roomUsers });
}

/**
 * POST /api/room/[roomId]/admins
 * Promote or demote a user.
 * Body: { userId: string, action: "promote" | "demote" }
 * Only the room owner can perform this action.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await getServerSession();

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!currentUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { roomId } = await params;

  const room = await prismaClient.room.findUnique({
    where: { code: roomId },
  });

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  // Verify the requester is the owner
  const requesterRoomUser = await prismaClient.roomUser.findUnique({
    where: {
      userId_roomId: {
        userId: currentUser.id,
        roomId: room.id,
      },
    },
  });

  if (!requesterRoomUser || requesterRoomUser.role !== "OWNER") {
    return NextResponse.json(
      { error: "Only the room owner can manage admins" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const { userId, action } = body as { userId: string; action: string };

  if (!userId || !action) {
    return NextResponse.json(
      { error: "userId and action are required" },
      { status: 400 }
    );
  }

  if (action !== "promote" && action !== "demote") {
    return NextResponse.json(
      { error: "action must be 'promote' or 'demote'" },
      { status: 400 }
    );
  }

  // Cannot modify the owner
  if (userId === currentUser.id) {
    return NextResponse.json(
      { error: "Cannot modify the owner's role" },
      { status: 400 }
    );
  }

  // Find the target RoomUser
  const targetRoomUser = await prismaClient.roomUser.findUnique({
    where: {
      userId_roomId: {
        userId,
        roomId: room.id,
      },
    },
  });

  if (!targetRoomUser) {
    return NextResponse.json(
      { error: "User is not a member of this room" },
      { status: 404 }
    );
  }

  // Cannot modify another owner (shouldn't happen, but guard against it)
  if (targetRoomUser.role === "OWNER") {
    return NextResponse.json(
      { error: "Cannot modify an owner's role" },
      { status: 400 }
    );
  }

  const newRole = action === "promote" ? "ADMIN" : "USER";

  // Don't update if already at the target role
  if (
    (action === "promote" && targetRoomUser.role === "ADMIN") ||
    (action === "demote" && targetRoomUser.role === "USER")
  ) {
    return NextResponse.json(
      { error: `User is already ${targetRoomUser.role}` },
      { status: 400 }
    );
  }

  try {
    const updated = await prismaClient.roomUser.update({
      where: {
        userId_roomId: {
          userId,
          roomId: room.id,
        },
      },
      data: { role: newRole },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
      },
    });

    return NextResponse.json({ roomUser: updated });
  } catch (error) {
    console.error("Error updating user role:", error);
    return NextResponse.json(
      { error: "Failed to update user role" },
      { status: 500 }
    );
  }
}
