/* eslint-disable @typescript-eslint/no-unused-vars */
import { prismaClient } from "@/app/lib/db";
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

      // Check admin status via RoomUser role (supports multiple admins)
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
        isAdmin = roomUser?.role === "ADMIN" || roomUser?.role === "OWNER";
        isOwner = roomUser?.role === "OWNER";
      }
  
      return NextResponse.json({ room, isAdmin, isOwner, userId: user?.id });
    } catch (error) {
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  }
