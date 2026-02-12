import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

// POST: Join a room (creates RoomUser entry if not exists)
export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/");
  // URL: /api/room/[roomId]/join => roomId is at index -2
  const roomCode = pathSegments[pathSegments.length - 2];

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 403 });
  }

  try {
    const room = await prismaClient.room.findUnique({
      where: { code: roomCode },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Upsert: create RoomUser if not exists, otherwise return existing
    const roomUser = await prismaClient.roomUser.upsert({
      where: {
        userId_roomId: {
          userId: user.id,
          roomId: room.id,
        },
      },
      update: {}, // No update needed if already exists
      create: {
        userId: user.id,
        roomId: room.id,
        role: "USER",
      },
    });

    return NextResponse.json({
      message: "Joined room",
      roomUser,
    });
  } catch (error) {
    console.error("Error joining room:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
