import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    const session = await getServerSession();
    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { email } = await req.json();
    if (!email) {
        return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const url = new URL(req.url);
    const pathSegments = url.pathname.split("/");
    const roomId = pathSegments[pathSegments.length - 2]; // e.g. /api/room/[roomId]/add-admin

    try {
        const currentUser = await prismaClient.user.findFirst({
            where: { email: session?.user?.email ?? "" }
        });

        if (!currentUser) {
            return NextResponse.json({ error: "User not found" }, { status: 403 });
        }

        const room = await prismaClient.room.findUnique({
            where: { code: roomId }
        });

        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        // Check if current user is admin
        const currentUserRole = await prismaClient.roomUser.findUnique({
             where: {
                 userId_roomId: {
                     userId: currentUser.id,
                     roomId: room.id
                 }
             }
        });
        const isAdmin = currentUser.id === room.adminId || currentUserRole?.role === "ADMIN";

        if (!isAdmin) {
            return NextResponse.json({ error: "Forbidden: Not an admin" }, { status: 403 });
        }

        // Find the user to promote
        const userToPromote = await prismaClient.user.findFirst({
            where: { email }
        });

        if (!userToPromote) {
            return NextResponse.json({ error: "User with this email not found" }, { status: 404 });
        }

        // Promote user
        await prismaClient.roomUser.upsert({
            where: {
                userId_roomId: {
                    userId: userToPromote.id,
                    roomId: room.id
                }
            },
            create: {
                userId: userToPromote.id,
                roomId: room.id,
                role: "ADMIN"
            },
            update: {
                role: "ADMIN"
            }
        });

        return NextResponse.json({ message: "User promoted to admin successfully" }, { status: 200 });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
