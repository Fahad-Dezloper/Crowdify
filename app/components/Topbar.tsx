/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-unused-vars */
"use client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronRight, Shield } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useWebSocket } from "../context/WebContext";
import { toast } from "sonner";
import { useState } from "react";
import AdminPanel from "./AdminPanel";

interface TopBarProps {
    userId: string;
}

const TopBar = ({ userId }: TopBarProps) => {
    // @ts-ignore
    const { userDets, isAdmin, isOwner } = useWebSocket();
    const [showAdminPanel, setShowAdminPanel] = useState(false);

    function copyToClipboard() {
        const value = `http://crowdify-one.vercel.app/room/${userId}`;
        navigator.clipboard.writeText(value)
            .then(() => {
                console.log("Copied to clipboard:", value);
                toast.success("Room link copied to clipboard!");
            })
            .catch(err => console.error("Failed to copy:", err));
    }

    return (
        <>
        <div className="w-full h-fit pt-4 pb-3 flex sm:flex-row justify-between items-center px-4 sm:px-6 md:px-4 gap-3 sm:gap-0">
            {/* Navigation */}
            <div className="flex items-center font-funnel text-white text-lg sm:text-xl md:text-2xl">
                <Link href="/" className="font-semibold">Home</Link>
                <span><ChevronRight /></span>
                <span className="text-[#808080]">Dashboard</span>
            </div>

            {/* User Actions */}
            <div className="flex gap-2 sm:gap-3 items-center">
                {isOwner && (
                    <Button
                        variant="outline"
                        className="text-sm sm:text-base px-3 sm:px-4 py-1 sm:py-2 flex items-center gap-1"
                        onClick={() => setShowAdminPanel(true)}
                    >
                        <Shield size={16} />
                        Manage
                    </Button>
                )}
                <Button className="text-sm sm:text-base px-3 sm:px-4 py-1 sm:py-2" onClick={copyToClipboard}>
                    Share
                </Button>
                <Popover>
                    <PopoverTrigger>
                        <Avatar>
                            <AvatarImage src={userDets?.data ? userDets.data.user.image : "https://github.com/shadcn.png"} alt="@shadcn" />
                            <AvatarFallback>FK</AvatarFallback>
                        </Avatar>
                    </PopoverTrigger>
                    <PopoverContent className="w-fit bg-black border-none">
                        <Button onClick={() => signOut()}>Sign out</Button>
                    </PopoverContent>
                </Popover>
            </div>
        </div>
        {showAdminPanel && <AdminPanel onClose={() => setShowAdminPanel(false)} />}
        </>
    );
}

export default TopBar;
