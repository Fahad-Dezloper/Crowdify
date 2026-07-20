/* eslint-disable @typescript-eslint/no-unused-vars */
import { prismaClient } from "@/app/lib/db";
import { isRoomAdmin } from "@/lib/roomAdmin";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/");
  const roomId = pathSegments[pathSegments.length - 1];

  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prismaClient.user.findFirst({
    where: {
      email: session?.user?.email ?? "",
    },
  });

  try {
    const room = await prismaClient.room.findUnique({
      where: { code: roomId },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    let membership: { role: string } | null = null;
    if (user) {
      membership = await prismaClient.roomUser.findUnique({
        where: {
          userId_roomId: {
            userId: user.id,
            roomId: room.id,
          },
        },
        select: { role: true },
      });
    }

    // Multi-admin: creator OR RoomUser.role === ADMIN
    const admin = isRoomAdmin(user?.id, room, membership);

    return NextResponse.json({
      room,
      isAdmin: admin,
      userId: user?.id,
      role: membership?.role ?? (user && user.id === room.adminId ? "ADMIN" : "USER"),
    });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
