import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

type AdminRole = "ADMIN" | "USER";

async function getCurrentUser() {
  const session = await getServerSession();

  if (!session?.user?.email) {
    return null;
  }

  return prismaClient.user.findFirst({
    where: {
      email: session.user.email,
    },
  });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  const { roomId: roomCode } = await context.params;
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId, role } = (await req.json()) as {
    userId?: string;
    role?: AdminRole;
  };

  if (!userId || (role !== "ADMIN" && role !== "USER")) {
    return NextResponse.json({ error: "Invalid admin update" }, { status: 400 });
  }

  const room = await prismaClient.room.findUnique({
    where: { code: roomCode },
  });

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const currentMember = await prismaClient.roomUser.findUnique({
    where: {
      userId_roomId: {
        userId: currentUser.id,
        roomId: room.id,
      },
    },
  });

  if (currentUser.id !== room.adminId && currentMember?.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can update room admins" }, { status: 403 });
  }

  if (userId === room.adminId && role !== "ADMIN") {
    return NextResponse.json({ error: "The room creator must remain an admin" }, { status: 400 });
  }

  await prismaClient.roomUser.upsert({
    where: {
      userId_roomId: {
        userId,
        roomId: room.id,
      },
    },
    update: { role },
    create: {
      userId,
      roomId: room.id,
      role,
    },
  });

  const users = await prismaClient.roomUser.findMany({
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
      role: "asc",
    },
  });

  return NextResponse.json({ users });
}
