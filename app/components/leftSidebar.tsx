/* eslint-disable @typescript-eslint/ban-ts-comment */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import LiteYouTubeEmbed from "react-lite-youtube-embed";
import { useWebSocket } from "../context/WebContext";
import Switch from "@/components/fancy/Button1";
import CopyButton from "@/components/fancy/CopytoClipboard";
import { FC, useCallback, useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import axios from "axios";
import { Search, Trash2, UserPlus } from "lucide-react";

interface LeftSidebarProps {
  addToQueue: (e: React.MouseEvent<HTMLButtonElement>) => void;
  inputLink: string;
  YT_REGEX: RegExp;
  setInputLink: (value: string) => void;
  isAdmin: boolean;
  roomId: string;
}

interface YouTubeSearchResult {
  id: {
    videoId: string;
  };
  snippet: {
    title: string;
    thumbnails: {
      default: {
        url: string;
      };
    };
  };
}

interface RoomAdmin {
  id: string;
  email: string;
  name: string;
  image: string;
  isOwner: boolean;
}

const extractVideoId = (url: string): string | null => {
  const regex =
    /(?:youtube\.com\/(?:[^\/]+\/.*|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
};

const LeftSidebar: FC<LeftSidebarProps> = ({
  addToQueue,
  inputLink,
  setInputLink,
  isAdmin,
  roomId,
}) => {
  // @ts-ignore
  const { songAddStatus, userCount } = useWebSocket();

  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<YouTubeSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [admins, setAdmins] = useState<RoomAdmin[]>([]);
  const [currentAdminUserId, setCurrentAdminUserId] = useState("");
  const [isLoadingAdmins, setIsLoadingAdmins] = useState(false);
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [removingAdminId, setRemovingAdminId] = useState("");
  const searchResultsRef = useRef<HTMLDivElement>(null);
  
  const videoId = extractVideoId(inputLink);

  const handleAddToQueue = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!inputLink.trim()) {
      setError("Please enter a YouTube link.");
      toast("Please enter a YouTube link.");
      return;
    }
    if (!videoId) {
      toast("Invalid Youtube URL");
      setError("Invalid YouTube URL.");
      return;
    }
    setError("");
    addToQueue(e);
  };

const handleSearch = async () => {
  if (!searchQuery.trim()) return;
  
  setIsSearching(true);
  setShowSearchResults(true);
  
  try {
    const response = await axios.get(`/api/youtube-search?q=${encodeURIComponent(searchQuery)}`);
    
    if (!response) {
      console.error("error while fetching song from youtube");
      toast("error while fetching song from youtube")
    }

    // console.log("data", response);
    
    const data = response;
    setSearchResults(data.data.items);
  } catch (err) {
    console.error("Search error:", err);
    toast("Failed to search. Please try again.");
    setSearchResults([]);
  } finally {
    setIsSearching(false);
  }
};

  const handleSelectVideo = (video: YouTubeSearchResult) => {
    const youtubeUrl = `https://www.youtube.com/watch?v=${video.id.videoId}`;
    setInputLink(youtubeUrl);
    setShowSearchResults(false);
    setSearchQuery("");
  };

  const fetchAdmins = useCallback(async () => {
    if (!isAdmin || !roomId) return;

    setIsLoadingAdmins(true);
    try {
      const response = await axios.get(`/api/room/${roomId}/admins`);
      setAdmins(response.data.admins ?? []);
      setCurrentAdminUserId(response.data.currentUserId ?? "");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.error
        : undefined;
      toast(message || "Failed to load room admins");
    } finally {
      setIsLoadingAdmins(false);
    }
  }, [isAdmin, roomId]);

  const handleAddAdmin = async () => {
    const email = adminEmail.trim();

    if (!email) {
      toast("Enter a user email first");
      return;
    }

    setIsAddingAdmin(true);
    try {
      const response = await axios.post(`/api/room/${roomId}/admins`, { email });
      toast("Admin added successfully");
      setAdminEmail("");
      setAdmins((prev) => {
        const nextAdmin = response.data.admin;
        if (!nextAdmin) return prev;
        const withoutDuplicate = prev.filter((admin) => admin.id !== nextAdmin.id);
        return [...withoutDuplicate, nextAdmin].sort((a, b) =>
          a.name.localeCompare(b.name),
        );
      });
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.error
        : undefined;
      toast(message || "Failed to add admin");
    } finally {
      setIsAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (admin: RoomAdmin) => {
    if (admin.isOwner) {
      toast("The room owner cannot be removed");
      return;
    }

    if (admin.id === currentAdminUserId) {
      toast("You cannot remove your own admin access");
      return;
    }

    setRemovingAdminId(admin.id);
    try {
      await axios.delete(`/api/room/${roomId}/admins`, {
        data: { userId: admin.id },
      });
      toast("Admin removed successfully");
      setAdmins((prev) => prev.filter((item) => item.id !== admin.id));
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.error
        : undefined;
      toast(message || "Failed to remove admin");
    } finally {
      setRemovingAdminId("");
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchResultsRef.current && !searchResultsRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className="w-full md:w-[40vw] lg:w-[23vw] h-full py-3 px-2 md:pt-5 md:px-3">
      <div className="w-full bg-white py-4 rounded-2xl flex flex-col h-full overflow-y-auto px-4">
        <div className="flex md:flex-col items-center">
          <h1 className="font-funnel text-3xl md:text-4xl text-center pb-3 md:pt-8 md:pb-4 font-semibold">
            Crowdify
          </h1>

          <div className="w-full flex md:flex-row-reverse justify-end md:justify-between items-center min-h-[60px] md:min-h-[80px]">
            {isAdmin && (
              <div className="hidden md:flex">
                <Switch />
              </div>
            )}
            <div className="py-1 md:py-2">
              <CopyButton roomId={roomId} />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm text-gray-700 font-semibold font-funnel">Total Users: <span className="font-funnel text-base text-blue-600">{userCount}</span></span>
          {isAdmin && (
            <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2">
              <span className="text-xs font-semibold text-gray-700">
                Room admins
              </span>
              <div className="flex flex-col gap-1">
                {isLoadingAdmins ? (
                  <span className="text-xs text-gray-500">Loading admins...</span>
                ) : admins.length > 0 ? (
                  admins.map((admin) => (
                    <div
                      key={admin.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1 text-xs text-gray-700"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[10px] font-semibold uppercase text-gray-700">
                          {admin.name?.[0] || admin.email[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            {admin.name}
                            {admin.isOwner ? " owner" : ""}
                          </div>
                          <div className="truncate text-[11px] text-gray-500">
                            {admin.email}
                          </div>
                        </div>
                      </div>
                      {!admin.isOwner && admin.id !== currentAdminUserId && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-red-500 hover:text-red-600"
                          onClick={() => handleRemoveAdmin(admin)}
                          disabled={removingAdminId === admin.id}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-gray-500">No admins yet</span>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="User email..."
                  className="text-black border bg-white"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
                <Button
                  className="w-fit md:w-auto"
                  onClick={handleAddAdmin}
                  disabled={isAddingAdmin}
                >
                  <UserPlus size={16} />
                  {isAddingAdmin ? "Adding" : "Add"}
                </Button>
              </div>
            </div>
          )}
          {songAddStatus || isAdmin ? (
            <>
              <div className="flex flex-col md:flex-row gap-2">
                {isAdmin && (
                  <div className="md:hidden flex w-full justify-end">
                    <Switch />
                  </div>
                )}
                <Input
                  placeholder="Add Song URL..."
                  className="text-black border"
                  value={inputLink}
                  onChange={(e) => setInputLink(e.target.value)}
                />
                <Button className="w-full md:w-auto" onClick={handleAddToQueue}>
                  Add to Queue
                </Button>
              </div>
              
              <div className="relative mt-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search YouTube..."
                    className="text-black border"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKeyPress}
                  />
                  <Button 
                    onClick={handleSearch}
                    disabled={isSearching}
                    className="w-fit md:w-auto"
                  >
                    {isSearching ? <><Search />...</> : <Search />}
                  </Button>
                </div>
                
                {/* Search Results Dropdown */}
                {showSearchResults && searchResults.length > 0 && (
                  <div 
                    ref={searchResultsRef}
                    className="absolute z-[999] mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"
                  >
                    {searchResults.map((result) => (
                      <div 
                        key={result.id.videoId}
                        className="flex items-center p-2 hover:bg-gray-100 cursor-pointer"
                        onClick={() => handleSelectVideo(result)}
                      >
                        <div className="flex-shrink-0 w-16 h-12 rounded-xl mr-2 overflow-hidden">
                          <img 
                            src={result.snippet.thumbnails.default.url} 
                            alt={result.snippet.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 truncate text-xs">
                          {result.snippet.title}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {error && <p className="text-red-500 text-sm">{error}</p>}
              {videoId && (
                <div className="bg-gray-900 border-gray-800 rounded-b-xl overflow-hidden mt-2">
                  <div className="w-full h-fit md:h-[23vh]">
                    <LiteYouTubeEmbed title="" id={videoId} />
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default LeftSidebar;
