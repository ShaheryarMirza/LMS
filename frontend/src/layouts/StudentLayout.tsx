import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isNativeContainer } from '../utils/deviceFingerprint';
import { CommandPaletteModal } from '../components/common/CommandPaletteModal';
import {
  BookOpen,
  LogOut,
  Search,
  User,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Sparkles,
} from 'lucide-react';

interface StudentLayoutProps {
  children: React.ReactNode;
  activeView?: 'COURSES' | 'PROFILE';
}

export const StudentLayout: React.FC<StudentLayoutProps> = ({ children, activeView = 'COURSES' }) => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const isNative = isNativeContainer();

  const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
  const isCoursesActive =
    activeView === 'COURSES' ||
    currentPath === '/student/dashboard' ||
    currentPath.startsWith('/student/courses');
  const isProfileActive = activeView === 'PROFILE' || currentPath.startsWith('/profile');

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Dark Slate Fixed-Height Sidebar with Zero Scroll Jumping */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen flex-col justify-between border-r border-slate-800 bg-[#0F172A] text-white transition-all duration-300 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Top Section */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-indigo-600/30 shrink-0">
                V
              </div>
              {!collapsed && (
                <div className="truncate">
                  <span className="font-extrabold text-sm tracking-tight text-white block truncate">
                    VMAFINTAX LMS
                  </span>
                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block -mt-1">
                    Student Portal
                  </span>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
            <a
              href="/student/dashboard"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs transition-all ${
                isCoursesActive
                  ? 'bg-indigo-600 text-white font-medium shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">My Courses</span>}
            </a>

            <a
              href="/profile"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs transition-all ${
                isProfileActive
                  ? 'bg-indigo-600 text-white font-medium shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Account Security</span>}
            </a>
          </nav>

          {/* Student Status Badge in Sidebar */}
          {!collapsed && (
            <div className="p-3 mx-3 mb-2 rounded-2xl bg-slate-900/90 border border-slate-800/80 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                <span>Enrolled Scholar</span>
              </div>
              <p className="text-xs font-mono font-bold text-slate-200">
                {user?.studentId || 'ID: VMAF-STUDENT'}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400">
                <ShieldCheck className="w-3 h-3" />
                <span>{isNative ? 'Protected Client' : 'Standard Web'}</span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Section - Viewport Pinned Footer */}
        <div className="p-3.5 border-t border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <a
              href="/profile"
              className="flex items-center gap-2.5 truncate p-1 rounded-xl hover:bg-slate-900 transition-colors flex-1 min-w-0"
              title="View Profile"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center border border-indigo-500/40 shrink-0">
                {user?.fullName?.charAt(0) || 'S'}
              </div>
              {!collapsed && (
                <div className="truncate text-left">
                  <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
                  <p className="text-[10px] text-slate-400 font-medium truncate">{user?.studentId || user?.email}</p>
                </div>
              )}
            </a>

            <button
              onClick={logout}
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors shrink-0"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${collapsed ? 'ml-20' : 'ml-64'}`}>
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-3">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            <span className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
              Student Learning Workspace
            </span>
          </div>

          <button
            onClick={() => setShowSearch(true)}
            className="flex items-center gap-3 px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-xl border border-slate-200 transition-all"
          >
            <Search className="w-4 h-4 text-slate-400" />
            <span>Search curriculum & lectures...</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono text-slate-500">
              Ctrl+K
            </kbd>
          </button>
        </header>

        {/* Page Content Canvas */}
        <main className="flex-1 p-6 sm:p-8 overflow-y-auto">{children}</main>
      </div>

      <CommandPaletteModal isOpen={showSearch} onClose={() => setShowSearch(false)} />
    </div>
  );
};
