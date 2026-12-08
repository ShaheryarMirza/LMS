import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CommandPaletteModal } from '../components/common/CommandPaletteModal';
import {
  GraduationCap,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Video,
} from 'lucide-react';

export type AdminTab = 'USERS' | 'ENROLLMENTS' | 'ZOOM';

interface AdminLayoutProps {
  children: React.ReactNode;
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const handleTabClick = (tab: AdminTab) => {
    setActiveTab(tab);
    let targetUrl = '/admin/users';
    if (tab === 'ENROLLMENTS') targetUrl = '/admin/enrollments';
    if (tab === 'ZOOM') targetUrl = '/admin/zoom';
    window.history.pushState({}, '', targetUrl);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Fixed Viewport Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen flex-col justify-between border-r border-slate-800 bg-[#0F172A] text-white transition-all duration-300 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* TOP: Brand Logo + Navigation Links (Scrollable if many links) */}
        <div className="flex flex-col flex-1 overflow-y-auto min-h-0">
          {/* Brand Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-indigo-600/30 shrink-0">
                V
              </div>
              {!collapsed && (
                <div className="truncate">
                  <span className="font-extrabold text-sm tracking-tight text-white block truncate">
                    ADMIN PORTAL
                  </span>
                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block -mt-1">
                    VMAFINTAX LMS
                  </span>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Streamlined Navigation */}
          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
            <button
              onClick={() => handleTabClick('USERS')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-all ${
                activeTab === 'USERS'
                  ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">User & Device Governance</span>}
            </button>

            <button
              onClick={() => handleTabClick('ENROLLMENTS')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-all ${
                activeTab === 'ENROLLMENTS'
                  ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Enrollment Management</span>}
            </button>

            {user?.role === 'SUPER_ADMIN' && (
              <button
                onClick={() => handleTabClick('ZOOM')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-all ${
                  activeTab === 'ZOOM'
                    ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Video className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">Zoom Integration</span>}
              </button>
            )}
          </nav>
        </div>

        {/* BOTTOM: Pinned Profile & Logout (ALWAYS visible, never scrolls off) */}
        <div className="shrink-0 border-t border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 truncate">
              <div className="w-8 h-8 rounded-full bg-indigo-600/20 text-indigo-300 font-bold text-xs flex items-center justify-center border border-indigo-500/30 shrink-0">
                {user?.fullName?.charAt(0) || 'A'}
              </div>
              {!collapsed && (
                <div className="truncate">
                  <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
                  <p className="text-[10px] text-indigo-400 uppercase font-semibold">
                    {user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Operational Admin'}
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={logout}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              title="Logout"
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
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100">
              {activeTab === 'ZOOM' ? (
                <Video className="w-4 h-4" />
              ) : activeTab === 'ENROLLMENTS' ? (
                <GraduationCap className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
            <div>
              <span className="text-sm font-extrabold text-slate-900 tracking-tight block">
                {activeTab === 'USERS' && 'User Provisioning & Device Governance'}
                {activeTab === 'ENROLLMENTS' && 'Student Enrollment & Roster Governance'}
                {activeTab === 'ZOOM' && 'Zoom Cloud Recording Integration'}
              </span>
              <span className="text-[11px] font-medium text-slate-500 block -mt-0.5">
                {activeTab === 'USERS' && 'Provision student/instructor accounts and govern hardware device bindings'}
                {activeTab === 'ENROLLMENTS' && 'Manage course enrollments, rosters, and time-bound access timelines'}
                {activeTab === 'ZOOM' && 'Configure Server-to-Server OAuth credentials, webhook verification, and test connectivity'}
              </span>
            </div>
          </div>

          <button
            onClick={() => setShowSearch(true)}
            className="flex items-center gap-3 px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold rounded-xl border border-slate-200 transition-all"
          >
            <Search className="w-4 h-4 text-slate-400" />
            <span>Search Platform...</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono text-slate-500 shadow-2xs">
              Ctrl+K
            </kbd>
          </button>
        </header>

        {/* Page Content Canvas */}
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>

      <CommandPaletteModal isOpen={showSearch} onClose={() => setShowSearch(false)} />
    </div>
  );
};
