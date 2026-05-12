/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"
import { useWebSocket } from "../context/WebContext";
import { Crown, ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

const MemberList = () => {
  // @ts-ignore
  const { members, isAdmin, updateMemberRole, creatorId } = useWebSocket();
  const [expanded, setExpanded] = useState(false);

  if (!members || members.length === 0) return null;

  return (
    <div className="w-full mt-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between text-sm font-semibold text-gray-700 font-funnel py-1"
      >
        <span>Members ({members.length})</span>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {expanded && (
        <div className="flex flex-col gap-1 mt-1 max-h-[30vh] overflow-y-auto">
          {members.map((member: any) => {
            const isCreator = member.user.id === creatorId;
            const isMemberAdmin = member.role === "ADMIN";

            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={member.user.image}
                    alt={member.user.name}
                    className="w-6 h-6 rounded-full flex-shrink-0"
                  />
                  <span className="text-xs text-gray-800 truncate">
                    {member.user.name}
                  </span>
                  {isCreator && (
                    <Crown size={12} className="text-yellow-500 flex-shrink-0" title="Room Creator" />
                  )}
                  {isMemberAdmin && !isCreator && (
                    <ShieldCheck size={12} className="text-blue-500 flex-shrink-0" title="Admin" />
                  )}
                </div>

                {isAdmin && !isCreator && (
                  <button
                    onClick={() =>
                      updateMemberRole(
                        member.user.id,
                        isMemberAdmin ? "USER" : "ADMIN"
                      )
                    }
                    className={`text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 transition-colors ${
                      isMemberAdmin
                        ? "bg-red-100 text-red-600 hover:bg-red-200"
                        : "bg-blue-100 text-blue-600 hover:bg-blue-200"
                    }`}
                    title={isMemberAdmin ? "Demote to User" : "Promote to Admin"}
                  >
                    {isMemberAdmin ? "Demote" : "Promote"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MemberList;
