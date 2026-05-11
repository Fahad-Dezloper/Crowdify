import { prismaClient } from "@/app/lib/db";
import type { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

type RoomMemberWithUser = {
  id: string;
  userId: string;
  roomId: string;
  role: Role;
  user: {
    id: string;
    name: string;
    email: string;
    image: string;
  };
};

export async function GET(req: NextRequest) {
    const session = await getServerSession(); // Get current user session
    const url = new URL(req.url);
    const pathSegments = url.pathname.split("/");
    const roomId = pathSegments[pathSegments.length - 1];
    // console.log("room id is here:-", roomId);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prismaClient.user.findFirst({
        where: {
            email: session?.user?.email ?? ""
        }
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  
    // console.log("finding room");
    try {
      const room = await prismaClient.room.findUnique({
        where: { code: roomId },
        include: {
          users: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                }
              }
            },
            orderBy: {
              role: "asc",
            }
          }
        }
      });
  
      if (!room) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }

      let users: RoomMemberWithUser[] = room.users;
      let roomUser = users.find((member) => member.userId === user.id);

      if (!roomUser) {
        const createdRoomUser = await prismaClient.roomUser.create({
          data: {
            roomId: room.id,
            userId: user.id,
            role: user.id === room.adminId ? "ADMIN" : "USER",
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              }
            }
          }
        });

        roomUser = createdRoomUser;
        users = [...users, createdRoomUser];
      } else if (user.id === room.adminId && roomUser.role !== "ADMIN") {
        const updatedRoomUser = await prismaClient.roomUser.update({
          where: { id: roomUser.id },
          data: { role: "ADMIN" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              }
            }
          }
        });

        roomUser = updatedRoomUser;
        users = users.map((member) =>
          member.id === updatedRoomUser.id ? updatedRoomUser : member,
        );
      }
  
      // console.log("room details", room);
      const isAdmin = roomUser.role === "ADMIN";
  
      return NextResponse.json({ room: { ...room, users }, isAdmin, userId: user?.id });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  }
