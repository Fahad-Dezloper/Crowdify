import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await getServerSession();

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prismaClient.user.findFirst({
    where: { email: session.user.email ?? "" },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { roomId } = await params;

  const room = await prismaClient.room.findUnique({
    where: { code: roomId },
  });

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  try {
    // Upsert: create RoomUser if not exists, otherwise do nothing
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

    return NextResponse.json({ roomUser });
  } catch (error) {
    console.error("Error joining room:", error);
    return NextResponse.json(
      { error: "Failed to join room" },
      { status: 500 }
    );
  }
}
