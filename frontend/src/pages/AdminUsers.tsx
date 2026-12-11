import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  UserPlus,
  RotateCcw,
  Search,
  Smartphone,
  Laptop,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Lock,
  Phone,
  Mail,
  ShieldAlert,
  Key,
  X,
  RefreshCw,
  Clock,
  Shield,
  ShieldCheck,
  Trash2,
  Pencil,
} from 'lucide-react';

interface ManagedUser {
  id: string;
  studentId: string | null;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  address?: string | null;
  bio?: string | null;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'SUPER_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  isActive: boolean;
  createdAt: string;
  deviceCount: number;
}

interface AdminUsersProps {
  onNotify?: (msg: { type: 'success' | 'error'; text: string }) => void;
}

export const AdminUsers: React.FC<AdminUsersProps> = ({ onNotify }) => {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [activeTab, setActiveTab] = useState<'STUDENTS' | 'INSTRUCTORS' | 'ADMINS'>('STUDENTS');
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showAddInstructorModal, setShowAddInstructorModal] = useState(false);
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [userToResetDevices, setUserToResetDevices] = useState<ManagedUser | null>(null);
  const [adminToDelete, setAdminToDelete] = useState<ManagedUser | null>(null);
  const [editingStudent, setEditingStudent] = useState<ManagedUser | null>(null);
  const [editStudentForm, setEditStudentForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    address: '',
  });
  const [editStudentSubmitting, setEditStudentSubmitting] = useState(false);

  // Form states - Add Student
  const [studentForm, setStudentForm] = useState({
    fullName: '',
    studentId: '',
    email: '',
    phoneNumber: '',
    password: '',
    address: '',
  });
  const [studentSubmitting, setStudentSubmitting] = useState(false);

  // Form states - Add Instructor
  const [instructorForm, setInstructorForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    bio: '',
  });
  const [instructorSubmitting, setInstructorSubmitting] = useState(false);

  // Form states - Add Admin
  const [adminForm, setAdminForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
  });
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  // Submitting states
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Fallback if non-superadmin was on ADMINS tab
  useEffect(() => {
    if (!isSuperAdmin && activeTab === 'ADMINS') {
      setActiveTab('STUDENTS');
    }
  }, [isSuperAdmin, activeTab]);

  // Fetch users directory
  const fetchUsers = async () => {
    setLoading(true);
    try {
      if (activeTab === 'ADMINS') {
        const res = await api.get('/admin/users/admins');
        const rawAdmins = res.data.data || [];
        setUsers(
          rawAdmins.map((a: any) => ({
            ...a,
            studentId: null,
            deviceCount: 0,
          }))
        );
      } else {
        const res = await api.get('/admin/users', {
          params: {
            role: activeTab === 'STUDENTS' ? 'STUDENT' : 'INSTRUCTOR',
            limit: 100,
          },
        });
        setUsers(res.data.data?.users || []);
      }
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load user directory',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [activeTab]);

  // Create Student
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentSubmitting(true);
    try {
      await api.post('/admin/users/student', {
        fullName: studentForm.fullName.trim(),
        studentId: studentForm.studentId.trim(),
        email: studentForm.email.trim() || undefined,
        phoneNumber: studentForm.phoneNumber.trim(),
        password: studentForm.password,
        address: studentForm.address.trim() || undefined,
      });
      onNotify?.({
        type: 'success',
        text: `Student "${studentForm.fullName}" (${studentForm.studentId}) created successfully!`,
      });
      setShowAddStudentModal(false);
      setStudentForm({
        fullName: '',
        studentId: '',
        email: '',
        phoneNumber: '',
        password: '',
        address: '',
      });
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to provision student account',
      });
    } finally {
      setStudentSubmitting(false);
    }
  };

  // Open Edit Student Modal
  const openEditStudentModal = (student: ManagedUser) => {
    setEditingStudent(student);
    setEditStudentForm({
      fullName: student.fullName || '',
      email: student.email || '',
      phoneNumber: student.phoneNumber || '',
      address: student.address || '',
    });
  };

  // Update Student
  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditStudentSubmitting(true);
    try {
      await api.patch(`/admin/users/${editingStudent.id}`, {
        fullName: editStudentForm.fullName.trim(),
        email: editStudentForm.email.trim(),
        phoneNumber: editStudentForm.phoneNumber.trim(),
        address: editStudentForm.address.trim(),
      });
      onNotify?.({
        type: 'success',
        text: `Student "${editStudentForm.fullName}" updated successfully!`,
      });
      setEditingStudent(null);
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update student details',
      });
    } finally {
      setEditStudentSubmitting(false);
    }
  };

  // Create Instructor
  const handleCreateInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    setInstructorSubmitting(true);
    try {
      await api.post('/admin/users/instructor', {
        fullName: instructorForm.fullName.trim(),
        email: instructorForm.email.trim().toLowerCase(),
        phoneNumber: instructorForm.phoneNumber.trim(),
        password: instructorForm.password,
        bio: instructorForm.bio.trim() || undefined,
      });
      onNotify?.({
        type: 'success',
        text: `Instructor "${instructorForm.fullName}" (${instructorForm.email}) created successfully!`,
      });
      setShowAddInstructorModal(false);
      setInstructorForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
        bio: '',
      });
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to provision instructor account',
      });
    } finally {
      setInstructorSubmitting(false);
    }
  };

  // Create Admin (Super Admin Only)
  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSubmitting(true);
    try {
      await api.post('/admin/users/admin', {
        fullName: adminForm.fullName.trim(),
        email: adminForm.email.trim().toLowerCase(),
        phoneNumber: adminForm.phoneNumber.trim(),
        password: adminForm.password,
      });
      onNotify?.({
        type: 'success',
        text: `Operational Admin "${adminForm.fullName}" created successfully!`,
      });
      setShowAddAdminModal(false);
      setAdminForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
      });
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create operational admin account',
      });
    } finally {
      setAdminSubmitting(false);
    }
  };

  // Toggle Admin Status (Super Admin Only)
  const handleToggleAdminStatus = async (adminUser: ManagedUser) => {
    try {
      const res = await api.patch(`/admin/users/admins/${adminUser.id}/status`);
      onNotify?.({
        type: 'success',
        text: res.data?.message || `Admin status updated for ${adminUser.fullName}`,
      });
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update admin status',
      });
    }
  };

  // Confirm Delete Admin (Super Admin Only)
  const handleConfirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    setDeleteSubmitting(true);
    try {
      const res = await api.delete(`/admin/users/admins/${adminToDelete.id}`);
      onNotify?.({
        type: 'success',
        text: res.data?.message || `Admin account "${adminToDelete.fullName}" removed successfully`,
      });
      setAdminToDelete(null);
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to remove admin account',
      });
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Reset Student Devices
  const handleConfirmResetDevices = async () => {
    if (!userToResetDevices) return;
    setResetSubmitting(true);
    try {
      const res = await api.delete(`/admin/users/${userToResetDevices.id}/devices`);
      onNotify?.({
        type: 'success',
        text: res.data?.message || `Device slots for ${userToResetDevices.fullName} have been reset successfully!`,
      });
      setUserToResetDevices(null);
      fetchUsers();
    } catch (err: any) {
      onNotify?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to reset registered devices',
      });
    } finally {
      setResetSubmitting(false);
    }
  };

  // Filtered list based on search
  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return users;
    return users.filter((u) => {
      const nameMatch = u.fullName.toLowerCase().includes(q);
      const studentIdMatch = u.studentId?.toLowerCase().includes(q);
      const emailMatch = u.email?.toLowerCase().includes(q);
      const phoneMatch = u.phoneNumber?.toLowerCase().includes(q);
      return nameMatch || studentIdMatch || emailMatch || phoneMatch;
    });
  }, [users, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header & Provisioning Action Controls */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            User Provisioning & Hardware Device Governance
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Administratively provision student and instructor credentials, manage administrative staff, and govern hardware device bindings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddStudentModal(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/25 transition-all flex items-center gap-2"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Add Student</span>
          </button>

          <button
            onClick={() => setShowAddInstructorModal(true)}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl shadow-md shadow-slate-900/25 transition-all flex items-center gap-2"
          >
            <UserPlus className="w-3.5 h-3.5 text-indigo-400" />
            <span>+ Add Instructor</span>
          </button>

          {isSuperAdmin && (
            <button
              onClick={() => setShowAddAdminModal(true)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-md shadow-purple-600/25 transition-all flex items-center gap-2"
            >
              <UserPlus className="w-3.5 h-3.5 text-purple-200" />
              <span>+ Add Admin</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter, Tabs, and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Tab Toggle: Students vs Instructors vs Admins (Super Admin only) */}
        <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
          <button
            onClick={() => setActiveTab('STUDENTS')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'STUDENTS'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Students Directory
          </button>
          <button
            onClick={() => setActiveTab('INSTRUCTORS')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'INSTRUCTORS'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Instructors Directory
          </button>
          {isSuperAdmin && (
            <button
              onClick={() => setActiveTab('ADMINS')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'ADMINS'
                  ? 'bg-white text-purple-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Admins Directory
            </button>
          )}
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'STUDENTS'
                  ? 'Search by name, Student ID, or phone...'
                  : 'Search by name, email, or phone...'
              }
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={fetchUsers}
            disabled={loading}
            className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl border border-slate-200 transition-all disabled:opacity-50"
            title="Refresh user directory"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Users Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs animate-pulse">
            Loading {activeTab.toLowerCase()} directory...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200">
              <Users className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">No {activeTab.toLowerCase()} found</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'No users match your search query.'
                : `No ${activeTab.toLowerCase()} have been provisioned yet. Use the action button above to add one.`}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3.5">{activeTab === 'ADMINS' ? 'Name' : 'User Details'}</th>
                <th className="px-6 py-3.5">{activeTab === 'STUDENTS' ? 'Student ID' : 'Email'}</th>
                <th className="px-6 py-3.5">Phone</th>
                {activeTab === 'STUDENTS' && <th className="px-6 py-3.5">Device Binding</th>}
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Created Date</th>
                {activeTab === 'STUDENTS' && <th className="px-6 py-3.5 text-right">Hardware Actions</th>}
                {activeTab === 'ADMINS' && <th className="px-6 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                  {/* Name + Initials */}
                  <td className="px-6 py-4 font-bold text-slate-900 flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full border font-extrabold flex items-center justify-center text-xs shrink-0 ${
                        activeTab === 'ADMINS'
                          ? 'bg-purple-50 border-purple-200 text-purple-700'
                          : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      }`}
                    >
                      {u.fullName.charAt(0)}
                    </div>
                    <div>
                      <span className="block font-bold">{u.fullName}</span>
                      <span className="text-[10px] text-slate-400 font-normal">ID: {u.id.slice(0, 8)}...</span>
                    </div>
                  </td>

                  {/* Identifier */}
                  <td className="px-6 py-4">
                    {activeTab === 'STUDENTS' ? (
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-800 border border-slate-200/80 rounded-lg font-mono text-[11px] font-bold">
                        {u.studentId || 'N/A'}
                      </span>
                    ) : (
                      <span className="text-slate-600 font-mono text-[11px]">{u.email || 'N/A'}</span>
                    )}
                  </td>

                  {/* Phone */}
                  <td className="px-6 py-4 text-slate-600">
                    <span className="flex items-center gap-1.5 font-mono text-[11px]">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {u.phoneNumber || 'N/A'}
                    </span>
                  </td>

                  {/* Registered Devices (Students only) */}
                  {activeTab === 'STUDENTS' && (
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1.5 ${
                            u.deviceCount >= 2
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : u.deviceCount === 1
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          <Laptop className="w-3 h-3" />
                          <span>{u.deviceCount} / 2 slots used</span>
                        </span>
                      </div>
                    </td>
                  )}

                  {/* Status */}
                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold text-[10px] tracking-wide inline-flex items-center gap-1 ${
                        u.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          u.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      ></span>
                      {u.status}
                    </span>
                  </td>

                  {/* Created Date */}
                  <td className="px-6 py-4 text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(u.createdAt).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </td>

                  {/* Actions (Students: Edit & Reset Devices) */}
                  {activeTab === 'STUDENTS' && (
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditStudentModal(u)}
                          title="Edit student details & notification email"
                          className="px-3 py-1.5 rounded-xl border bg-slate-50 hover:bg-indigo-600 hover:text-white text-slate-700 border-slate-200 hover:border-indigo-600 text-xs font-bold inline-flex items-center gap-1.5 transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setUserToResetDevices(u)}
                          disabled={u.deviceCount === 0}
                          title={
                            u.deviceCount === 0
                              ? 'No devices registered yet'
                              : 'Reset all registered devices for this student'
                          }
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                            u.deviceCount > 0
                              ? 'bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-700 border-amber-200 hover:border-amber-500 shadow-2xs'
                              : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                          }`}
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span>Reset Devices</span>
                        </button>
                      </div>
                    </td>
                  )}

                  {/* Actions (Admins: Toggle Status & Delete) */}
                  {activeTab === 'ADMINS' && (
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleToggleAdminStatus(u)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                            u.status === 'ACTIVE'
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                          }`}
                          title={u.status === 'ACTIVE' ? 'Suspend admin access' : 'Activate admin access'}
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>

                        <button
                          onClick={() => setAdminToDelete(u)}
                          className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all"
                          title="Delete admin account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 1: ADD STUDENT (Strictly No Course Selection)                */}
      {/* ----------------------------------------------------------------- */}
      {showAddStudentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Provision Student Account</h3>
                  <p className="text-[11px] text-slate-500">Student ID is the unique immutable identifier</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddStudentModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={studentForm.fullName}
                  onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Student ID <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. STU-2026-001"
                  value={studentForm.studentId}
                  onChange={(e) => setStudentForm({ ...studentForm, studentId: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">Used by student to log in alongside their password.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address (Notification Email)
                </label>
                <input
                  type="email"
                  placeholder="e.g. student@example.com"
                  value={studentForm.email}
                  onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Used for course &amp; live class email notifications. Login remains via Student ID.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. +1 555-0123"
                  value={studentForm.phoneNumber}
                  onChange={(e) => setStudentForm({ ...studentForm, phoneNumber: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Temporary / Initial Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={studentForm.password}
                  onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Address (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 123 Learning Way, Suite 4"
                  value={studentForm.address}
                  onChange={(e) => setStudentForm({ ...studentForm, address: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={studentSubmitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
                >
                  {studentSubmitting ? 'Creating...' : '+ Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 1B: EDIT STUDENT                                            */}
      {/* ----------------------------------------------------------------- */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Edit Student Account</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    ID: {editingStudent.studentId || 'N/A'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editStudentForm.fullName}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, fullName: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address (Notification Email)
                </label>
                <input
                  type="email"
                  placeholder="e.g. student@example.com"
                  value={editStudentForm.email}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, email: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Notification Email — Login remains strictly via Student ID.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={editStudentForm.phoneNumber}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, phoneNumber: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={editStudentForm.address}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, address: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editStudentSubmitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
                >
                  {editStudentSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 2: ADD INSTRUCTOR                                           */}
      {/* ----------------------------------------------------------------- */}
      {showAddInstructorModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center">
                  <UserPlus className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Provision Instructor Account</h3>
                  <p className="text-[11px] text-slate-500">Instructors use Email to access course studio</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddInstructorModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateInstructor} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Prof. Alan Turing"
                  value={instructorForm.fullName}
                  onChange={(e) => setInstructorForm({ ...instructorForm, fullName: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. aturing@vmafintax.edu"
                  value={instructorForm.email}
                  onChange={(e) => setInstructorForm({ ...instructorForm, email: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. +1 555-0188"
                  value={instructorForm.phoneNumber}
                  onChange={(e) => setInstructorForm({ ...instructorForm, phoneNumber: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Temporary / Initial Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={instructorForm.password}
                  onChange={(e) => setInstructorForm({ ...instructorForm, password: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Professional Bio (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Specialization, degrees, or certifications..."
                  value={instructorForm.bio}
                  onChange={(e) => setInstructorForm({ ...instructorForm, bio: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddInstructorModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={instructorSubmitting}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md shadow-slate-900/20 transition-all disabled:opacity-50"
                >
                  {instructorSubmitting ? 'Creating...' : '+ Create Instructor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 3: ADD OPERATIONAL ADMIN (Super Admin Only)                 */}
      {/* ----------------------------------------------------------------- */}
      {showAddAdminModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Provision Operational Admin</h3>
                  <p className="text-[11px] text-slate-500">Create administrative staff account with management access</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddAdminModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jane Smith"
                  value={adminForm.fullName}
                  onChange={(e) => setAdminForm({ ...adminForm, fullName: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. janesmith@admin.com"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. +1 555-0199"
                  value={adminForm.phoneNumber}
                  onChange={(e) => setAdminForm({ ...adminForm, phoneNumber: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Temporary / Initial Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddAdminModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-md shadow-purple-600/20 transition-all disabled:opacity-50"
                >
                  {adminSubmitting ? 'Creating...' : '+ Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 4: DELETE ADMIN CONFIRMATION (Super Admin Only)             */}
      {/* ----------------------------------------------------------------- */}
      {adminToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Delete Admin Account</h3>
                <p className="text-[11px] text-slate-500">Irrevocable action</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete the admin account for{' '}
              <strong className="text-slate-900 font-bold">{adminToDelete.fullName}</strong> ({adminToDelete.email})?
              All administrative permissions and active sessions will be revoked immediately.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAdminToDelete(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={handleConfirmDeleteAdmin}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {deleteSubmitting ? 'Deleting...' : 'Delete Admin'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 5: RESET REGISTERED DEVICES CONFIRMATION                    */}
      {/* ----------------------------------------------------------------- */}
      {userToResetDevices && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Key className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="font-extrabold text-slate-900 text-sm">Reset Hardware Device Slots?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                This will unbind all active registered devices ({userToResetDevices.deviceCount} registered) for student{' '}
                <span className="font-bold text-slate-800">{userToResetDevices.fullName}</span> (
                <span className="font-mono text-slate-700">{userToResetDevices.studentId}</span>).
              </p>
              <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200 mt-2">
                The student will be able to bind up to 2 fresh devices upon their next logins.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-3">
              <button
                type="button"
                disabled={resetSubmitting}
                onClick={() => setUserToResetDevices(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetSubmitting}
                onClick={handleConfirmResetDevices}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md shadow-amber-600/20 transition-all text-xs disabled:opacity-50"
              >
                {resetSubmitting ? 'Resetting...' : 'Yes, Reset Device Slots'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
