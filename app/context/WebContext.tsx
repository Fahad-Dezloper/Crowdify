/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { fetchRoomDetails } from "../lib/fns/roomDetails";
import { toast } from "sonner";
import axios from "axios";

interface RoomUserWithUser {
  id: string;
  userId: string;
  roomId: string;
  role: "USER" | "ADMIN" | "OWNER";
  user: {
    id: string;
    name: string;
    email: string;
    image: string;
  };
}

interface WebSocketContextProps {
  messages: string[];
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
}

const WebSocketContext = createContext<WebSocketContextProps | undefined>(undefined);

// @ts-ignore
export const WebSocketProvider:React.FC<{ children: React.ReactNode; roomId: string; userId: string }> = ({children, roomId, userId}: {children: React.ReactNode}) => {
  const [queue, setQueue] = useState<any[]>([])
  const [messages, setMessages] = useState<string[]>([]);
  const [nowPlaying, setNowPlaying] = useState(null);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [userUpvotes, setUserUpvotes] = useState(new Set());
    // const [input, setInput] = useState("");
    const [roomData, setRoomData] = useState(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isOwner, setIsOwner] = useState(false);
    const [creatorId, setCreatorId] = useState(null);
    const [roomUsers, setRoomUsers] = useState<RoomUserWithUser[]>([]);
    // const [userId, setUserId] = useState(null);
    interface UserDetails {
      user: {
        email: string;
      };
    }
    const [userDets, setUserDets] = useState<UserDetails | null>(null);
    const [userCount, setUsersCount] = useState(0);
    const [chatPaused, setChatPaused] = useState(false);
    const [songAddStatus, setSongAddStatus] = useState(false);
    const [roomIdd, setRoomIdd] = useState<string | null>(null);
    const wsRef = useRef<WebSocket | null>(null);

    const fetchDets = async () => {
      // @ts-ignore
        try{
          const res = await fetchRoomDetails(roomId);
          setRoomData(res?.room.room);
          setIsAdmin(res?.room.isAdmin);
          setIsOwner(res?.room.isOwner ?? false);
          setRoomData(res?.room);
          setUserDets(res?.user);
          setCreatorId(res?.room.room.adminId);
        } catch {
          console.log("error while fetching from context")
        }
    }

    // Auto-join the room when entering (creates RoomUser record if not exists)
    const joinRoom = async () => {
      try {
        await axios.post(`/api/room/${roomId}/join`);
      } catch (error) {
        console.log("Error auto-joining room:", error);
      }
    };

    // Fetch room members (for admin panel)
    const fetchRoomUsers = async () => {
      try {
        const res = await axios.get(`/api/room/${roomId}/admins`);
        setRoomUsers(res.data.roomUsers);
      } catch (error) {
        // Non-owners will get 403 here, which is expected
        console.log("Could not fetch room users (likely not owner)");
      }
    };

    // Promote a user to ADMIN
    const promoteToAdmin = async (targetUserId: string) => {
      try {
        await axios.post(`/api/room/${roomId}/admins`, {
          userId: targetUserId,
          action: "promote",
        });
        toast.success("User promoted to admin");
        await fetchRoomUsers(); // Refresh the list
        await fetchDets(); // Refresh room details
      } catch (error: any) {
        const msg = error?.response?.data?.error ?? "Failed to promote user";
        toast.error(msg);
      }
    };

    // Demote a user from ADMIN to USER
    const demoteFromAdmin = async (targetUserId: string) => {
      try {
        await axios.post(`/api/room/${roomId}/admins`, {
          userId: targetUserId,
          action: "demote",
        });
        toast.success("User demoted to regular user");
        await fetchRoomUsers(); // Refresh the list
        await fetchDets(); // Refresh room details
      } catch (error: any) {
        const msg = error?.response?.data?.error ?? "Failed to demote user";
        toast.error(msg);
      }
    };

    useEffect(() => {
      if (roomId) {
        joinRoom(); // Auto-join to create RoomUser record
        fetchDets();
      }
    }, [roomId]);

    // Fetch room users whenever isOwner changes to true
    useEffect(() => {
      if (isOwner && roomId) {
        fetchRoomUsers();
      }
    }, [isOwner, roomId]);

    useEffect(() => {
        if (!roomId || !userId) {
          console.error("Either room id or userId is not there",  userId, roomId);
        }

        const ws = new WebSocket("wss://crowdify-backend-production.up.railway.app");

        wsRef.current = ws;

        ws.onopen = () => {
          setSocket(ws);
          ws.send(JSON.stringify({ type: "join", roomId: roomId, userId: userId }));
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            switch (data.type){
              case "message":
                setMessages((prev) => [...prev, data]);
                break;
              case "userCount":
                console.log("new user data", data);
                setUsersCount(data.count);
                break;
              case "songQueue":
                setQueue(data.queue);
                break;
              case "voteUpdate":
                setQueue(data.queue);
                break;
              case "nowPlaying":
                setNowPlaying(data.song);
                break;
              case "chatStatus":
                setChatPaused(data.paused);
                break;
              case "allowSongAdd":
                setSongAddStatus(data.paused);
                break;
              default:
              console.log("Unknown Websocket event:", data);
            }
          } catch (error) {
            console.error("Error parsing WebSocket message:", error);
          }
        };


        ws.onerror = (event) => {
          console.error("WebSocket Error:", event);
        };

        ws.onclose = () => {
          console.log("WebSocket Disconnected");
          setSocket(null);
        };

        return () => {
          ws.close();
        };

    }, [roomId]);

    const sendMessage = (text: any, sender: any = userDets?.user?.email || "unknown") => {
      if (wsRef.current) {
        wsRef.current.send(JSON.stringify({ type: "message", text, sender }));
      }
    };

    const addSong = (song: any) => {
      if (wsRef.current) {
        wsRef.current.send(JSON.stringify({ type: "addSong", song, roomId }));
      }
    };

    const upvoteSong = (songId: unknown, userId: any) => {
      if (!songId || !userId) return;

      setQueue((prevQueue) =>
        prevQueue.map((song) => {
          if (song.streamId === songId) {
            if (userUpvotes.has(songId)) {
              wsRef.current?.send(
                JSON.stringify({
                  type: "voteUpdate",
                  songId,
                  userId,
                  voteType: "downvote",
                })
              );

              setUserUpvotes((prev) => {
                const updated = new Set(prev);
                updated.delete(songId);
                return updated;
              });

              return { ...song, upvoteCount: Math.max(song.upvoteCount - 1, 0) };
            }

            wsRef.current?.send(
              JSON.stringify({
                type: "voteUpdate",
                songId,
                userId,
                voteType: "upvote",
              })
            );

            setUserUpvotes((prev) => new Set([...prev, songId]));
            return { ...song, upvoteCount: song.upvoteCount + 1 };
          }
          return song;
        })
      );
    };

    const nextSong = () => {
      if(!userId) return;
      wsRef.current?.send(
        JSON.stringify({
          type: "nextSong",
        })
      );
    }

    const prevSong = () => {
      if(!userId) return;
      wsRef.current?.send(
        JSON.stringify({
          type: "prevSong",
        })
      );
    }

    const messageControl = () => {
      if(!userId) return;
      wsRef.current?.send(
        JSON.stringify({
          type: "chatpause"
        })
      )
    }

    const allowSongAdd = () => {
      if(!userId) return;
      if(songAddStatus){
        toast("Users are not allowed to Enter Songs");
      } else {
        toast("Users are allowed to Enter Songs");
      }
      wsRef.current?.send(
        JSON.stringify({
          type: "allowSongAdd"
        })
      )
    }

      return (
        // @ts-ignore
        <WebSocketContext.Provider value={{ messages, sendMessage, queue, addSong, upvoteSong, userUpvotes, setUserUpvotes, userId, roomIdd, isAdmin, isOwner, socket, nowPlaying, nextSong, prevSong, messageControl, chatPaused, allowSongAdd, songAddStatus, userDets, creatorId, userCount, roomUsers, promoteToAdmin, demoteFromAdmin, fetchRoomUsers }}>
          {children}
        </WebSocketContext.Provider>
      );
}

export const useWebSocket = () => {
    const context = useContext(WebSocketContext);
    if (!context) {
      throw new Error("useWebSocket must be used within a WebSocketProvider");
    }
    return context;
  };
