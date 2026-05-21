import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { type NextRequest, NextResponse } from "next/server";

const getRoomCodeFromRequest = (req: NextRequest) => {
  const pathSegments = new URL(req.url).pathname.split("/");
  return pathSegments[pathSegments.length - 2];
};

const getCurrentUserAndRoom = async (req: NextRequest) => {
  const session = await getServerSession();

  if (!session?.user?.email) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const roomCode = getRoomCodeFromRequest(req);
  const [currentUser, room] = await Promise.all([
    prismaClient.user.findFirst({
      where: { email: session.user.email },
    }),
    prismaClient.room.findUnique({
      where: { code: roomCode },
    }),
  ]);

  if (!currentUser) {
    return {
      error: NextResponse.json({ error: "Current user not found" }, { status: 403 }),
    };
  }

  if (!room) {
    return {
      error: NextResponse.json({ error: "Room not found" }, { status: 404 }),
    };
  }

  const currentMembership = await prismaClient.roomUser.findUnique({
    where: {
      userId_roomId: {
        userId: currentUser.id,
        roomId: room.id,
      },
    },
  });

  const canManageAdmins =
    room.adminId === currentUser.id || currentMembership?.role === "ADMIN";

  if (!canManageAdmins) {
    return {
      error: NextResponse.json({ error: "Only room admins can manage admins" }, { status: 403 }),
    };
  }

  return { currentUser, room };
};

export async function GET(req: NextRequest) {
  try {
    const result = await getCurrentUserAndRoom(req);
    if (result.error) return result.error;

    const { currentUser, room } = result;

    const adminMemberships = await prismaClient.roomUser.findMany({
      where: {
        roomId: room.id,
        role: "ADMIN",
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
          },
        },
      },
      orderBy: {
        user: {
          name: "asc",
        },
      },
    });

    return NextResponse.json({
      admins: adminMemberships.map((membership) => ({
        id: membership.user.id,
        email: membership.user.email,
        name: membership.user.name,
        image: membership.user.image,
        isOwner: membership.user.id === room.adminId,
      })),
      currentUserId: currentUser.id,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { email } = await req.json();
  const targetEmail = typeof email === "string" ? email.trim() : "";

  if (!targetEmail) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  try {
    const result = await getCurrentUserAndRoom(req);
    if (result.error) return result.error;

    const { room } = result;

    const targetUser = await prismaClient.user.findFirst({
      where: {
        email: {
          equals: targetEmail,
          mode: "insensitive",
        },
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "User must sign in once before they can be made an admin" },
        { status: 404 },
      );
    }

    await prismaClient.roomUser.upsert({
      where: {
        userId_roomId: {
          userId: targetUser.id,
          roomId: room.id,
        },
      },
      create: {
        userId: targetUser.id,
        roomId: room.id,
        role: "ADMIN",
      },
      update: {
        role: "ADMIN",
      },
    });

    return NextResponse.json({
      message: "Admin added successfully",
      admin: {
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.name,
        image: targetUser.image,
        isOwner: targetUser.id === room.adminId,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { userId } = await req.json();
  const targetUserId = typeof userId === "string" ? userId.trim() : "";

  if (!targetUserId) {
    return NextResponse.json({ error: "User id is required" }, { status: 400 });
  }

  try {
    const result = await getCurrentUserAndRoom(req);
    if (result.error) return result.error;

    const { currentUser, room } = result;

    if (targetUserId === room.adminId) {
      return NextResponse.json(
        { error: "The room owner cannot be removed as admin" },
        { status: 400 },
      );
    }

    if (targetUserId === currentUser.id) {
      return NextResponse.json(
        { error: "You cannot remove your own admin access" },
        { status: 400 },
      );
    }

    const targetMembership = await prismaClient.roomUser.findUnique({
      where: {
        userId_roomId: {
          userId: targetUserId,
          roomId: room.id,
        },
      },
    });

    if (!targetMembership || targetMembership.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    await prismaClient.roomUser.update({
      where: {
        userId_roomId: {
          userId: targetUserId,
          roomId: room.id,
        },
      },
      data: {
        role: "USER",
      },
    });

    return NextResponse.json({ message: "Admin removed successfully" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
