/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @next/next/no-img-element */
"use client"
import { useWebSocket } from "../context/WebContext";
import { Crown, Shield, ShieldOff, User, X } from "lucide-react";
import { useState } from "react";

interface AdminPanelProps {
  onClose: () => void;
}

const AdminPanel = ({ onClose }: AdminPanelProps) => {
  // @ts-ignore
  const { roomUsers, promoteToAdmin, demoteFromAdmin, isOwner, userId } = useWebSocket();
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);

  const handlePromote = async (targetUserId: string) => {
    setLoadingUserId(targetUserId);
    await promoteToAdmin(targetUserId);
    setLoadingUserId(null);
  };

  const handleDemote = async (targetUserId: string) => {
    setLoadingUserId(targetUserId);
    await demoteFromAdmin(targetUserId);
    setLoadingUserId(null);
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "OWNER":
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
            <Crown size={12} />
            Owner
          </span>
        );
      case "ADMIN":
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
            <Shield size={12} />
            Admin
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            <User size={12} />
            User
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[80vh] overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold font-funnel flex items-center gap-2">
            <Shield size={20} className="text-blue-600" />
            Manage Members
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* User List */}
        <div className="p-4 overflow-y-auto max-h-[60vh] space-y-3">
          {roomUsers && roomUsers.length > 0 ? (
            roomUsers.map((ru: { id: string; userId: string; role: string; user: { id: string; name: string; email: string; image: string } }) => (
              <div
                key={ru.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={ru.user.image || "https://github.com/shadcn.png"}
                    alt={ru.user.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-gray-800">
                      {ru.user.name}
                    </span>
                    <span className="text-xs text-gray-400">{ru.user.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {getRoleBadge(ru.role)}

                  {/* Only OWNER can promote/demote, and cannot modify themselves or other owners */}
                  {isOwner && ru.role !== "OWNER" && ru.user.id !== userId && (
                    <button
                      onClick={() =>
                        ru.role === "ADMIN"
                          ? handleDemote(ru.user.id)
                          : handlePromote(ru.user.id)
                      }
                      disabled={loadingUserId === ru.user.id}
                      className={`p-1.5 rounded-lg transition-colors ${
                        ru.role === "ADMIN"
                          ? "text-red-500 hover:bg-red-50"
                          : "text-blue-500 hover:bg-blue-50"
                      } ${loadingUserId === ru.user.id ? "opacity-50 cursor-not-allowed" : ""}`}
                      title={ru.role === "ADMIN" ? "Demote to user" : "Promote to admin"}
                    >
                      {ru.role === "ADMIN" ? (
                        <ShieldOff size={18} />
                      ) : (
                        <Shield size={18} />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center text-gray-400 py-8">
              No members found
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 rounded-b-2xl">
          <p className="text-xs text-gray-400 text-center">
            {isOwner
              ? "As the room owner, you can promote users to admin or demote admins."
              : "Only the room owner can manage admin roles."}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
