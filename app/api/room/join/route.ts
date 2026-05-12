import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    const session = await getServerSession();
    const { roomId } = await req.json();

    const user = await prismaClient.user.findFirst({
        where: {
            email: session?.user?.email ?? ""
        }
    });

    if (!user) {
        return NextResponse.json({
            message: "Unauthenticated"
        }, {
            status: 403
        });
    }

    try {
        const room = await prismaClient.room.findUnique({
            where: { code: roomId },
        });

        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        // Upsert: create RoomUser if not already a member, otherwise return existing
        const roomUser = await prismaClient.roomUser.upsert({
            where: {
                userId_roomId: {
                    userId: user.id,
                    roomId: room.id,
                },
            },
            update: {},
            create: {
                userId: user.id,
                roomId: room.id,
                role: "USER",
            },
        });

        return NextResponse.json({
            message: "Joined room",
            role: roomUser.role,
        }, {
            status: 200
        });
    } catch (e) {
        console.log(e);
        return NextResponse.json({
            message: "Error while joining room"
        }, {
            status: 500
        });
    }
}
