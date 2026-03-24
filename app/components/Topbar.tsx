/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-unused-vars */
"use client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronRight } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useWebSocket } from "../context/WebContext";
import { toast } from "sonner";

interface TopBarProps {
    userId: string;
}

const TopBar = ({ userId }: TopBarProps) => {
    // @ts-ignore
    const { userDets } = useWebSocket();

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
        <div className="w-full h-fit pt-4 pb-3 px-4 sm:px-6 md:px-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
                {/* Navigation */}
                <div className="flex items-center font-funnel text-white text-lg sm:text-xl md:text-2xl">
                    <Link href="/" className="font-semibold transition-colors hover:text-blue-300">Home</Link>
                    <span className="text-slate-500"><ChevronRight /></span>
                    <span className="text-slate-300">Dashboard</span>
                </div>

                {/* User Actions */}
                <div className="flex gap-2 sm:gap-3 items-center self-end sm:self-auto">
                    <Button className="text-sm sm:text-base px-3 sm:px-4 py-1 sm:py-2 border border-blue-400/30 bg-gradient-to-r from-blue-500 to-violet-500 text-white shadow-lg shadow-blue-950/40 transition hover:scale-[1.02] hover:from-blue-400 hover:to-violet-400" onClick={copyToClipboard}>
                        Share
                    </Button>
                    <Popover>
                        <PopoverTrigger>
                            <Avatar className="h-11 w-11 border border-white/20 ring-2 ring-white/10">
                                <AvatarImage src={userDets?.data ? userDets.data.user.image : "https://github.com/shadcn.png"} alt="@shadcn" />
                                <AvatarFallback className="bg-slate-900 text-slate-100">FK</AvatarFallback>
                            </Avatar>
                        </PopoverTrigger>
                        <PopoverContent className="w-fit border border-white/10 bg-[#090d16] text-white shadow-2xl">
                            <Button className="border border-white/10 bg-white/5 text-white hover:bg-white/10" onClick={() => signOut()}>Sign out</Button>
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
        </div>
    );
}

export default TopBar;
