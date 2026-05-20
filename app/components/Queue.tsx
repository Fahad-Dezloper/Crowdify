/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"
import { AnimatePresence, motion } from "framer-motion"
import { ChartNoAxesColumn, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react"
import { useEffect, useState } from "react"
import { useWebSocket } from "../context/WebContext"

type QueueItem = {
  thumbnail?: string;
  hasLiked: boolean;
  title: string;
  upvoteCount: number;
  streamId: string;
}

const Queue = () => {
  // @ts-ignore
  const { queue, upvoteSong, userUpvotes, setUserUpvotes, userId } = useWebSocket()
  const [recentlyVotedSongId, setRecentlyVotedSongId] = useState<string | null>(null)

  const handleUpvote = (songId: string) => {
    if (!songId || !userId) {
      return console.error("something missing")
    }

    const newUpvotes = new Set(userUpvotes)
    if (newUpvotes.has(songId)) {
      newUpvotes.delete(songId)
    } else {
      newUpvotes.add(songId)
    }

    setUserUpvotes(newUpvotes)
    upvoteSong(songId, userId)
    setRecentlyVotedSongId(songId)
  }

  useEffect(() => {
    if (!recentlyVotedSongId) return

    const timeout = window.setTimeout(() => {
      setRecentlyVotedSongId(null)
    }, 650)

    return () => window.clearTimeout(timeout)
  }, [recentlyVotedSongId])

  function concatenateWithinLimit(text: any) {
    let count = 0
    let result = ""
    const safeText = String(text)

    for (const char of safeText) {
      if (char !== " ") count++
      if (count > 20) break
      result += char
    }

    return result
  }

  return (
    <div className="bg-white flex flex-col md:gap-2 gap-4 pb-4 pt-4 overflow-x-auto scrolll px-6 rounded-2xl w-full h-full">
      <div className="w-full flex justify-between items-center">
        <h1 className="text-xl font-roboto font-semibold">Next in Row</h1>
        {/* {userId ? userId : "no user id"} */}
        <div className="flex items-center gap-3">
          <div className="p-2 border-2 rounded-full cursor-pointer hover:bg-gray-200 duration-200 ease-in-out">
            <ChevronLeft size={18} className="" />
          </div>
          <div className="p-2 border-2 rounded-full cursor-pointer hover:bg-gray-200 duration-200 ease-in-out">
            <ChevronRight size={18} />
          </div>
        </div>
      </div>

      <div className="flex overflow-x-auto items-end w-full gap-3 scrolll h-full">
        {queue.length > 0 ? (
          <AnimatePresence initial={false}>
            {queue.map((item: QueueItem) => {
              const isLiked = item.hasLiked || userUpvotes.has(item.streamId)
              const wasJustVoted = recentlyVotedSongId === item.streamId

              return (
                <motion.div
                  layout
                  key={item.streamId}
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: wasJustVoted ? 1.03 : 1,
                    boxShadow: wasJustVoted
                      ? "0 18px 35px rgba(34, 197, 94, 0.22)"
                      : "0 0 0 rgba(34, 197, 94, 0)",
                  }}
                  exit={{ opacity: 0, y: 12, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="flex flex-col min-w-[33vw] max-w-[36vw] overflow-hidden shrink-0 md:min-w-0 md:w-[13vw] gap-4 border h-full rounded-2xl text-black hover:bg-gray-50 p-2 items-center justify-between"
                >
                  <div className="flex flex-col items-center gap-2 h-full">
                    <div className="min-w-[12vw] min-h-[12vh] rounded-xl overflow-hidden">
                      <img
                        src={item.thumbnail}
                        alt="Preview Image"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h1 className="text-xs font-semibold leading-none text-center">
                      {concatenateWithinLimit(item.title)}
                    </h1>
                  </div>

                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-1 text-gray-400">
                      <ChartNoAxesColumn size={20} />
                      <span>
                        {typeof item.upvoteCount === "number" && item.upvoteCount > 0
                          ? item.upvoteCount
                          : ""}
                      </span>
                    </div>

                    <motion.button
                      onClick={() => handleUpvote(item.streamId)}
                      whileTap={{ scale: 0.86 }}
                      animate={wasJustVoted ? { y: [0, -5, 0] } : { y: 0 }}
                      transition={{ duration: 0.35 }}
                      className={`px-2 py-1 rounded-md transition-colors duration-200 ${
                        isLiked ? "bg-green-500 text-white" : "bg-gray-200 text-black"
                      }`}
                    >
                      <ChevronUp className={`${isLiked ? "text-white" : "text-gray-400"}`} />
                      {/* {userUpvotes.has(item.streamId) ? "Upvoted" : "Upvote"} */}
                    </motion.button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        ) : (
          <div className="w-full h-full ">No song in queue at the moment</div>
        )}
      </div>
    </div>
  )
}

export default Queue
