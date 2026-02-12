import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

// GET: List all admins and users in a room
export async function GET(req: NextRequest) {
  const session = await getServerSession();
  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/");
  // URL: /api/room/[roomId]/admins => roomId is at index -2
  const roomCode = pathSegments[pathSegments.length - 2];

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const room = await prismaClient.room.findUnique({
      where: { code: roomCode },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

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
      orderBy: {
        role: "asc", // ADMIN first, then OWNER, then USER (alphabetical)
      },
    });

    return NextResponse.json({ roomUsers });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// POST: Promote a user to ADMIN or demote back to USER
export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/");
  const roomCode = pathSegments[pathSegments.length - 2];

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!currentUser) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 403 });
  }

  try {
    const room = await prismaClient.room.findUnique({
      where: { code: roomCode },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if the current user is an admin or owner of this room
    const currentRoomUser = await prismaClient.roomUser.findUnique({
      where: {
        userId_roomId: {
          userId: currentUser.id,
          roomId: room.id,
        },
      },
    });

    if (!currentRoomUser || (currentRoomUser.role !== "ADMIN" && currentRoomUser.role !== "OWNER")) {
      return NextResponse.json(
        { error: "Only admins can manage other admins" },
        { status: 403 }
      );
    }

    const { targetUserId, action } = await req.json();

    if (!targetUserId || !action) {
      return NextResponse.json(
        { error: "targetUserId and action are required" },
        { status: 400 }
      );
    }

    // Find the target user's room membership
    const targetRoomUser = await prismaClient.roomUser.findUnique({
      where: {
        userId_roomId: {
          userId: targetUserId,
          roomId: room.id,
        },
      },
    });

    if (!targetRoomUser) {
      return NextResponse.json(
        { error: "User is not in this room" },
        { status: 404 }
      );
    }

    // Prevent modifying the room owner
    if (targetRoomUser.role === "OWNER") {
      return NextResponse.json(
        { error: "Cannot modify the room owner's role" },
        { status: 403 }
      );
    }

    // Only OWNER can promote/demote
    if (currentRoomUser.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the room owner can promote or demote admins" },
        { status: 403 }
      );
    }

    if (action === "promote") {
      const updated = await prismaClient.roomUser.update({
        where: { id: targetRoomUser.id },
        data: { role: "ADMIN" },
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
      return NextResponse.json({ message: "User promoted to admin", roomUser: updated });
    } else if (action === "demote") {
      const updated = await prismaClient.roomUser.update({
        where: { id: targetRoomUser.id },
        data: { role: "USER" },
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
      return NextResponse.json({ message: "User demoted to regular user", roomUser: updated });
    } else {
      return NextResponse.json(
        { error: "Invalid action. Use 'promote' or 'demote'" },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Error managing admins:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
