import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { LogOut, Shield } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <header className="bg-[#0F172A] text-white border-b border-slate-800 sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <a href="/" className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-indigo-600/30">
            V
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              VMAFINTAX LMS
            </span>
            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block -mt-1">
              Enterprise LMS
            </span>
          </div>
        </a>

        {/* User Status & Controls */}
        {user && (
          <div className="flex items-center gap-4">
            {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
              <a
                href="/admin"
                className="px-3 py-1 bg-rose-950 text-rose-300 border border-rose-800 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-rose-900 transition-all"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin Control</span>
              </a>
            )}

            {/* Role Badge */}
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : user.role === 'INSTRUCTOR'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
            }`}>
              {user.role}
            </span>

            {/* Profile Info */}
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-300">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-200">
                {user.fullName.charAt(0)}
              </div>
              <span className="font-medium">{user.fullName}</span>
            </div>

            {/* Logout */}
            <button
              onClick={logout}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
