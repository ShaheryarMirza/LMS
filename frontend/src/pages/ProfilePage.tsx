import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { InstructorLayout } from '../layouts/InstructorLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import {
  User,
  Shield,
  Key,
  Lock,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  AlertCircle,
  Save,
  ArrowLeft,
  Briefcase,
  Smartphone,
} from 'lucide-react';

interface ProfileData {
  id: string;
  studentId?: string | null;
  email?: string | null;
  fullName: string;
  phoneNumber?: string | null;
  address?: string | null;
  bio?: string | null;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'SUPER_ADMIN';
  status: string;
  isActive: boolean;
  createdAt: string;
}

export const ProfilePage: React.FC = () => {
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [activeTab, setActiveTab] = useState<'PERSONAL' | 'SECURITY'>('PERSONAL');
  const [loading, setLoading] = useState<boolean>(true);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states - Personal Details
  const [personalForm, setPersonalForm] = useState({
    email: '',
    phoneNumber: '',
    address: '',
    bio: '',
  });
  const [personalSubmitting, setPersonalSubmitting] = useState(false);

  // Form states - Security
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  // Fetch current user profile
  const fetchProfile = async () => {
    try {
      const res = await api.get('/users/profile');
      const data = res.data.data;
      setProfile(data);
      setPersonalForm({
        email: data.email || '',
        phoneNumber: data.phoneNumber || '',
        address: data.address || '',
        bio: data.bio || '',
      });
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to fetch user profile',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Handle Personal Details Update
  const handleUpdatePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setPersonalSubmitting(true);
    setBannerMsg(null);
    try {
      const payload: { email?: string; phoneNumber?: string; address?: string; bio?: string } = {
        phoneNumber: personalForm.phoneNumber.trim() || undefined,
        address: personalForm.address.trim() || undefined,
      };

      if (profile?.role === 'STUDENT') {
        payload.email = personalForm.email.trim();
      }

      if (profile?.role === 'INSTRUCTOR') {
        payload.bio = personalForm.bio.trim() || undefined;
      }

      const res = await api.patch('/users/profile', payload);
      setProfile(res.data.data);
      setBannerMsg({
        type: 'success',
        text: 'Personal details updated successfully!',
      });
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update personal details',
      });
    } finally {
      setPersonalSubmitting(false);
    }
  };

  // Handle Security & Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setBannerMsg({
        type: 'error',
        text: 'New password and confirm password do not match.',
      });
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setBannerMsg({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }

    setPasswordSubmitting(true);
    try {
      await api.post('/users/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });

      setBannerMsg({
        type: 'success',
        text: 'Your password has been changed successfully!',
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to change password. Please check your current password.',
      });
    } finally {
      setPasswordSubmitting(false);
    }
  };

  // Profile Content Wrapped in Role Layout
  const content = (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Breadcrumb & Title */}
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <User className="w-6 h-6 text-indigo-600" />
          <span>Profile & Security Settings</span>
        </h1>
        <p className="text-xs text-slate-500">
          Manage your personal identity information, verified contact details, and account credentials.
        </p>
      </div>

      {/* Global Feedback Banner */}
      {bannerMsg && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between border shadow-xs ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{bannerMsg.text}</span>
          </div>
          <button
            onClick={() => setBannerMsg(null)}
            className="font-bold underline text-slate-500 hover:text-slate-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="flex items-center p-1 bg-slate-200/60 rounded-2xl max-w-sm">
        <button
          onClick={() => setActiveTab('PERSONAL')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'PERSONAL'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Personal Details
        </button>
        <button
          onClick={() => setActiveTab('SECURITY')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'SECURITY'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Security & Password
        </button>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400 text-xs animate-pulse bg-white rounded-3xl border border-slate-200">
          Loading profile settings...
        </div>
      ) : !profile ? (
        <div className="p-16 text-center text-slate-400 text-xs bg-white rounded-3xl border border-slate-200">
          Profile data unavailable.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-8">
          {/* ================================================================= */}
          {/* TAB 1: PERSONAL DETAILS                                          */}
          {/* ================================================================= */}
          {activeTab === 'PERSONAL' && (
            <form onSubmit={handleUpdatePersonal} className="space-y-6">
              {/* Header profile info */}
              <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-black text-xl flex items-center justify-center shrink-0">
                  {profile.fullName.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">{profile.fullName}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                      {profile.role}
                    </span>
                    {profile.studentId && (
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono font-bold">
                        {profile.studentId}
                      </span>
                    )}
                    {profile.email && (
                      <span className="text-slate-500 font-mono text-[11px]">{profile.email}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Read-Only Administrative Fields Banner */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-600 flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-800">Governance Policy: </span>
                  Account identity, Full Name, and unique Student ID are verified and administratively governed.
                  Contact your coordinator to modify core identity parameters.
                </div>
              </div>

              {/* Read-Only Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Full Name (Read-Only)</label>
                  <input
                    type="text"
                    disabled
                    value={profile.fullName}
                    className="w-full text-xs p-3 bg-slate-100/70 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-not-allowed"
                  />
                </div>

                {profile.role === 'STUDENT' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      Student ID (Read-Only)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={profile.studentId || 'N/A'}
                      className="w-full text-xs p-3 bg-slate-100/70 border border-slate-200 rounded-xl font-mono text-slate-700 font-semibold cursor-not-allowed"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      Official Email (Read-Only)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={profile.email || 'N/A'}
                      className="w-full text-xs p-3 bg-slate-100/70 border border-slate-200 rounded-xl font-mono text-slate-700 font-semibold cursor-not-allowed"
                    />
                  </div>
                )}
              </div>

              {/* Editable Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>Contact Phone Number</span>
                  </label>
                  <input
                    type="tel"
                    value={personalForm.phoneNumber}
                    onChange={(e) => setPersonalForm({ ...personalForm, phoneNumber: e.target.value })}
                    placeholder="e.g. +92 300 1234567"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>Residential Address / City</span>
                  </label>
                  <input
                    type="text"
                    value={personalForm.address}
                    onChange={(e) => setPersonalForm({ ...personalForm, address: e.target.value })}
                    placeholder="e.g. Lahore, Pakistan"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              {/* Student Notification Email */}
              {profile.role === 'STUDENT' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Notification Email — Login remains via Student ID</span>
                  </label>
                  <input
                    type="email"
                    value={personalForm.email}
                    onChange={(e) => setPersonalForm({ ...personalForm, email: e.target.value })}
                    placeholder="e.g. student@example.com"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Used strictly to receive course enrollment, new lesson, and live class email alerts. You will still sign in using your Student ID.
                  </p>
                </div>
              )}

              {/* Instructor Bio / Qualifications */}
              {profile.role === 'INSTRUCTOR' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    <span>Instructor Bio & Academic Qualifications</span>
                  </label>
                  <textarea
                    rows={3}
                    value={personalForm.bio}
                    onChange={(e) => setPersonalForm({ ...personalForm, bio: e.target.value })}
                    placeholder="e.g. FCA, 15+ years Corporate Taxation Specialist..."
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>
              )}

              <div className="flex justify-end pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={personalSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{personalSubmitting ? 'Saving Changes...' : 'Save Profile Details'}</span>
                </button>
              </div>
            </form>
          )}

          {/* ================================================================= */}
          {/* TAB 2: SECURITY & PASSWORD                                       */}
          {/* ================================================================= */}
          {activeTab === 'SECURITY' && (
            <form onSubmit={handleChangePassword} className="space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-600" />
                  <span>Account Password Update</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update your authentication password to ensure maximum security across registered hardware.
                </p>
              </div>

              <div className="space-y-4 max-w-lg">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Current Password *</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    placeholder="Enter your current password"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-slate-400" />
                    <span>New Password *</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    placeholder="Minimum 6 characters"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-slate-400" />
                    <span>Confirm New Password *</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                    }
                    placeholder="Confirm new password"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={passwordSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>{passwordSubmitting ? 'Updating Password...' : 'Change Password'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );

  // Wrap in layout matching user role
  if (authUser?.role === 'INSTRUCTOR') {
    return <InstructorLayout>{content}</InstructorLayout>;
  }

  if (authUser?.role === 'ADMIN' || authUser?.role === 'SUPER_ADMIN') {
    return (
      <AdminLayout activeTab="USERS" setActiveTab={() => {}}>
        {content}
      </AdminLayout>
    );
  }

  return <StudentLayout>{content}</StudentLayout>;
};
export default ProfilePage;
