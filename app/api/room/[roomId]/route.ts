import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const session = await getServerSession(); // Get current user session
    const url = new URL(req.url);
    const pathSegments = url.pathname.split("/");
    const roomId = pathSegments[pathSegments.length - 1];

    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prismaClient.user.findFirst({
        where: {
            email: session?.user?.email ?? ""
        }
    });

    try {
      const room = await prismaClient.room.findUnique({
        where: { code: roomId },
      });

      if (!room) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }

      // Check role via RoomUser table instead of room.adminId comparison
      let isAdmin = false;
      let isOwner = false;

      if (user) {
        const roomUser = await prismaClient.roomUser.findUnique({
          where: {
            userId_roomId: {
              userId: user.id,
              roomId: room.id,
            },
          },
        });

        if (roomUser) {
          isOwner = roomUser.role === "OWNER";
          isAdmin = roomUser.role === "ADMIN" || roomUser.role === "OWNER";
        }
      }

      return NextResponse.json({ room, isAdmin, isOwner, userId: user?.id });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  }
