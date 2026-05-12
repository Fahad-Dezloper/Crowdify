/* eslint-disable @typescript-eslint/no-unused-vars */
import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest) {
    const session = await getServerSession();
    const url = new URL(req.url);
    const pathSegments = url.pathname.split("/");
    // URL: /api/room/[roomId]/role -> roomId is second to last
    const roomCode = pathSegments[pathSegments.length - 2];
    const { targetUserId, role } = await req.json();

    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!targetUserId || !role || !["ADMIN", "USER"].includes(role)) {
        return NextResponse.json({ error: "Invalid request. Provide targetUserId and role (ADMIN or USER)." }, { status: 400 });
    }

    const user = await prismaClient.user.findFirst({
        where: {
            email: session.user.email ?? ""
        }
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

        // Verify the requesting user is an admin
        const requestingUser = await prismaClient.roomUser.findUnique({
            where: {
                userId_roomId: {
                    userId: user.id,
                    roomId: room.id,
                },
            },
        });

        if (!requestingUser || requestingUser.role !== "ADMIN") {
            return NextResponse.json({ error: "Only admins can change roles" }, { status: 403 });
        }

        // Prevent demoting the room creator
        if (targetUserId === room.adminId && role === "USER") {
            return NextResponse.json({ error: "Cannot demote the room creator" }, { status: 403 });
        }

        // Update the target user's role
        const updatedRoomUser = await prismaClient.roomUser.update({
            where: {
                userId_roomId: {
                    userId: targetUserId,
                    roomId: room.id,
                },
            },
            data: { role },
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

        return NextResponse.json({
            message: `User role updated to ${role}`,
            member: updatedRoomUser,
        });
    } catch (error) {
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
