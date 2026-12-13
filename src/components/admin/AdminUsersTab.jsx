import React from 'react';
import { Award, Ban, UserCheck, Trash2 } from 'lucide-react';

export default function AdminUsersTab({ users, onUpdateUser, onDeleteUser }) {
  return (
    <div className="space-y-2.5">
      {users.map((u) => (
        <div
          key={u.id}
          className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm truncate">{u.full_name}</span>
              <span className="text-xs text-zinc-400">@{u.username}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold ${
                  u.status === 'blocked'
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {u.status}
              </span>
            </div>
            <p className="text-xs text-zinc-400 truncate mt-0.5">
              {u.email} • Role: {u.role} • Books: {u.book_count || 0}
            </p>
          </div>

          {u.role !== 'admin' && (
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                onClick={() =>
                  onUpdateUser(
                    u.id,
                    { role: u.role === 'trusted' ? 'user' : 'trusted' },
                    u.role === 'trusted' ? 'Reverted to standard user' : 'Promoted to Trusted'
                  )
                }
                className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                {u.role === 'trusted' ? 'Trusted ✓' : 'Make Trusted'}
              </button>

              <button
                onClick={() =>
                  onUpdateUser(
                    u.id,
                    { status: u.status === 'blocked' ? 'active' : 'blocked' },
                    u.status === 'blocked' ? 'User unblocked' : 'User blocked'
                  )
                }
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  u.status === 'blocked'
                    ? 'bg-emerald-600/20 text-emerald-300'
                    : 'bg-amber-600/20 text-amber-300'
                }`}
              >
                {u.status === 'blocked' ? (
                  <>
                    <UserCheck className="w-3.5 h-3.5" /> Unblock
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5" /> Block
                  </>
                )}
              </button>

              <button
                onClick={() => onDeleteUser(u)}
                className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 cursor-pointer"
                title="Delete User Account"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}