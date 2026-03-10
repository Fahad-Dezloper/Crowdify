"use client";
import { X, Shield, ShieldOff, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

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

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  roomUsers: RoomUserWithUser[];
  onPromote: (userId: string) => void;
  onDemote: (userId: string) => void;
}

const roleSortOrder: Record<string, number> = {
  OWNER: 0,
  ADMIN: 1,
  USER: 2,
};

const AdminPanel = ({
  isOpen,
  onClose,
  roomUsers,
  onPromote,
  onDemote,
}: AdminPanelProps) => {
  if (!isOpen) return null;

  const sortedUsers = [...roomUsers].sort(
    (a, b) => (roleSortOrder[a.role] ?? 3) - (roleSortOrder[b.role] ?? 3)
  );

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "OWNER":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            <Crown size={12} />
            Owner
          </span>
        );
      case "ADMIN":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            <Shield size={12} />
            Admin
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
            User
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl w-full max-w-md mx-4 max-h-[80vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            Manage Members
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Member List */}
        <div className="flex-1 overflow-y-auto px-6 py-3">
          {sortedUsers.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No members found</p>
          ) : (
            <ul className="space-y-3">
              {sortedUsers.map((roomUser) => (
                <li
                  key={roomUser.id}
                  className="flex items-center justify-between py-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={roomUser.user.image || "https://github.com/shadcn.png"}
                      alt={roomUser.user.name}
                      className="w-9 h-9 rounded-full flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {roomUser.user.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {roomUser.user.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    {getRoleBadge(roomUser.role)}

                    {/* Only show action buttons for non-owners */}
                    {roomUser.role !== "OWNER" && (
                      <>
                        {roomUser.role === "USER" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-2 border-blue-200 text-blue-700 hover:bg-blue-50"
                            onClick={() => onPromote(roomUser.userId)}
                            title="Promote to Admin"
                          >
                            <Shield size={14} className="mr-1" />
                            Promote
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-2 border-red-200 text-red-700 hover:bg-red-50"
                            onClick={() => onDemote(roomUser.userId)}
                            title="Demote to User"
                          >
                            <ShieldOff size={14} className="mr-1" />
                            Demote
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t bg-gray-50 rounded-b-2xl">
          <p className="text-xs text-gray-500 text-center">
            Admins can skip songs, pause chat, and toggle song submissions.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
