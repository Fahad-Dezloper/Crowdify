/* eslint-disable @typescript-eslint/no-unused-vars */
import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const session = await getServerSession();
    const url = new URL(req.url);
    const pathSegments = url.pathname.split("/");
    // URL: /api/room/[roomId]/members -> roomId is second to last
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

        const members = await prismaClient.roomUser.findMany({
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
        });

        return NextResponse.json({ members });
    } catch (error) {
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
