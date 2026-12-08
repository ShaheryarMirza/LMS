import React, { useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getDeviceInfo, isNativeContainer } from '../utils/deviceFingerprint';
import {
  GraduationCap,
  Briefcase,
  Lock,
  User as UserIcon,
  Mail,
  AlertCircle,
  ShieldAlert,
  ArrowRight,
  Info,
  Laptop,
  Monitor,
  X,
  CheckCircle2,
} from 'lucide-react';

export const AuthPage: React.FC = () => {
  const { login } = useAuth();
  const isNative = isNativeContainer();

  // On Standard Browsers, default to STAFF. Inside Native Apps, default to STUDENT.
  const [activeTab, setActiveTab] = useState<'STUDENT' | 'STAFF'>(
    isNative ? 'STUDENT' : 'STAFF'
  );

  // Student Credentials
  const [studentId, setStudentId] = useState('');
  const [studentPassword, setStudentPassword] = useState('');

  // Staff Credentials
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');

  // State feedback
  const [error, setError] = useState<string | null>(null);
  const [deviceLimitError, setDeviceLimitError] = useState<string | null>(null);
  const [browserBlockedModal, setBrowserBlockedModal] = useState(false);
  const [browserBlockedMessage, setBrowserBlockedMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDeviceLimitError(null);
    setLoading(true);

    try {
      const deviceInfo = getDeviceInfo();
      const res = await api.post('/auth/login', {
        identifier: studentId.trim(),
        password: studentPassword,
        deviceInfo,
      });

      const { token, user } = res.data.data;
      login(token, user);
      window.location.href = '/student/dashboard';
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.message || 'Authentication failed. Please verify your Student ID and password.';

      if (
        err.response?.status === 403 &&
        (errorMsg.toLowerCase().includes('browser access') ||
          errorMsg.toLowerCase().includes('official vmafintax app'))
      ) {
        setBrowserBlockedMessage(errorMsg);
        setBrowserBlockedModal(true);
      } else if (err.response?.status === 403 && errorMsg.toLowerCase().includes('device limit')) {
        setDeviceLimitError(errorMsg);
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDeviceLimitError(null);
    setLoading(true);

    try {
      const deviceInfo = getDeviceInfo();
      const res = await api.post('/auth/login', {
        identifier: staffEmail.trim().toLowerCase(),
        password: staffPassword,
        deviceInfo,
      });

      const { token, user } = res.data.data;
      login(token, user);

      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
        window.location.href = '/admin/users';
      } else {
        window.location.href = '/instructor/courses';
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Authentication failed. Please verify your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-between items-center px-4 py-8 relative overflow-hidden">
      {/* Background Subtle Gradient Blobs */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navbar / Brand */}
      <header className="w-full max-w-5xl flex items-center justify-between py-2 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-indigo-600/30">
            V
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight text-white block">VMAFINTAX LMS</span>
            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block -mt-1">
              Enterprise Academy
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-400 bg-slate-800/60 px-3 py-1.5 rounded-full border border-slate-700/60">
          {isNative ? (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 font-bold">Native Blackout Container Active</span>
            </>
          ) : (
            <>
              <Laptop className="w-3.5 h-3.5 text-indigo-400" />
              <span>Standard Browser Session</span>
            </>
          )}
        </div>
      </header>

      {/* Main Login Card Container */}
      <div className="w-full max-w-md my-8 z-10">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Portal Sign In</h1>
            <p className="text-xs text-slate-500 font-medium">
              Select your role to access your personalized learning workspace
            </p>
          </div>

          {/* Dual Role Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold text-slate-600">
            <button
              type="button"
              onClick={() => {
                setActiveTab('STUDENT');
                setError(null);
                setDeviceLimitError(null);
              }}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition-all ${
                activeTab === 'STUDENT'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Student Login</span>
              {!isNative && (
                <span className="w-2 h-2 rounded-full bg-amber-500" title="Native app required" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('STAFF');
                setError(null);
                setDeviceLimitError(null);
              }}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition-all ${
                activeTab === 'STAFF'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'hover:text-slate-900'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span>Instructor / Staff</span>
            </button>
          </div>

          {/* Alert Box for Students on Standard Web Browsers */}
          {activeTab === 'STUDENT' && !isNative && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-amber-900 shadow-xs">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Browser Access Disabled for Students
                </h4>
                <p className="text-xs font-medium text-amber-800 leading-relaxed">
                  Students cannot access protected video lectures via web browsers. Please open your installed VMAFINTAX Windows Desktop Application (.exe) to log in.
                </p>
                <div className="pt-2 flex flex-wrap gap-2 text-[10px] font-bold text-amber-900">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 rounded-lg">
                    <Monitor className="w-3 h-3 text-amber-700" /> Windows Desktop App (.exe)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Device Limit Reached Modal / Banner (Strict Security Notice) */}
          {deviceLimitError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-900 shadow-xs">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                  Device Limit Reached (Max 2 Devices)
                </h4>
                <p className="text-xs font-medium text-rose-700 leading-relaxed">
                  Your student account is already bound to 2 authorized devices. To log in from this hardware,
                  please contact your institute administrator to reset your device slots.
                </p>
              </div>
            </div>
          )}

          {/* Generic Error Banner */}
          {error && !deviceLimitError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Student Login Form */}
          {activeTab === 'STUDENT' && (
            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Student ID
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. VMAF-001"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:bg-white transition-all uppercase"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Issued upon administrative enrollment (alphanumeric code).
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
              >
                <span>{loading ? 'Verifying Hardware & Binding...' : 'Sign In as Student'}</span>
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}

          {/* Instructor / Staff Login Form */}
          {activeTab === 'STAFF' && (
            <form onSubmit={handleStaffLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Staff Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="instructor@vmafintax.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
              >
                <span>{loading ? 'Authenticating Staff...' : 'Sign In as Staff'}</span>
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}

          {/* Mandatory Footnote: No Public Signup Notice */}
          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed">
            <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
            <p>
              Account creation is strictly handled by Administration. Contact your institute coordinator if you
              do not have credentials.
            </p>
          </div>
        </div>
      </div>

      {/* Modal Dialog: Browser Access Disabled for Students */}
      {browserBlockedModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setBrowserBlockedModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900">Browser Access Disabled</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {browserBlockedMessage ||
                  'Students cannot access protected video lectures via web browsers. Please download and launch the official VMAFINTAX Windows Desktop Application (.exe) to access your lectures.'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                How to access your courses:
              </h5>
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Windows Desktop:</strong> Download and launch the official <em>VMAFINTAX LMS (.exe)</em> client on your Windows PC.
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBrowserBlockedModal(false)}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all shadow-md"
            >
              Understand & Close
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-[11px] text-slate-500 font-medium z-10 py-2">
        VMAFINTAX LMS &copy; 2026 • Enterprise DRM & Device Binding Enforced
      </footer>
    </div>
  );
};
