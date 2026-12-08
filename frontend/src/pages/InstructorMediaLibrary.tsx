import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { InstructorLayout } from '../layouts/InstructorLayout';
import { ProtectedPlayer } from '../components/player/ProtectedPlayer';
import {
  Video,
  Search,
  Filter,
  Trash2,
  Play,
  Lock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  X,
  FileVideo,
  ShieldCheck,
  Film,
} from 'lucide-react';

interface VideoAssetItem {
  id: string;
  lessonId: string;
  rawUrl: string | null;
  hlsManifestUrl: string | null;
  duration: number | null;
  status: 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';
  encryptionKeyId: string | null;
  lesson: {
    id: string;
    title: string;
    orderIndex: number;
    module: {
      id: string;
      title: string;
      course: {
        id: string;
        title: string;
      };
    };
  };
}

export const InstructorMediaLibrary: React.FC = () => {
  const [assets, setAssets] = useState<VideoAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');

  // Preview Modal
  const [previewAsset, setPreviewAsset] = useState<VideoAssetItem | null>(null);

  // Delete Confirmation Modal
  const [assetToDelete, setAssetToDelete] = useState<VideoAssetItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // 1. Fetch Assets
  const fetchAssets = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get('/media/instructor-assets');
      setAssets(res.data.data || []);
    } catch (err: any) {
      console.error('Failed to load media assets:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to load media assets from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, []);

  // 2. Extract unique courses for filtering
  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    assets.forEach((a) => {
      const c = a.lesson?.module?.course;
      if (c && c.id) {
        map.set(c.id, c.title);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [assets]);

  // 3. Filter assets
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      // Course filter
      if (selectedCourseFilter !== 'ALL') {
        if (asset.lesson?.module?.course?.id !== selectedCourseFilter) {
          return false;
        }
      }

      // Status filter
      if (selectedStatusFilter !== 'ALL') {
        if (asset.status !== selectedStatusFilter) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const lessonTitle = asset.lesson?.title?.toLowerCase() || '';
        const courseTitle = asset.lesson?.module?.course?.title?.toLowerCase() || '';
        const moduleTitle = asset.lesson?.module?.title?.toLowerCase() || '';
        const assetId = asset.id.toLowerCase();
        return (
          lessonTitle.includes(query) ||
          courseTitle.includes(query) ||
          moduleTitle.includes(query) ||
          assetId.includes(query)
        );
      }

      return true;
    });
  }, [assets, selectedCourseFilter, selectedStatusFilter, searchQuery]);

  // 4. KPI Calculations
  const stats = useMemo(() => {
    const total = assets.length;
    const ready = assets.filter((a) => a.status === 'READY').length;
    const processing = assets.filter((a) => a.status === 'PROCESSING' || a.status === 'PENDING').length;
    const totalSecs = assets.reduce((acc, curr) => acc + (curr.duration || 0), 0);
    const totalHours = (totalSecs / 3600).toFixed(1);

    return { total, ready, processing, totalHours };
  }, [assets]);

  // Format Duration helper
  const formatDuration = (seconds?: number | null) => {
    if (!seconds || seconds <= 0) return '—';
    const mins = Math.floor(seconds / 60);
    const remainingSecs = seconds % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remainingMins = mins % 60;
      return `${hrs}h ${remainingMins}m`;
    }
    return `${mins}m ${remainingSecs}s`;
  };

  // 5. Handle Delete Video Asset
  const handleDeleteConfirm = async () => {
    if (!assetToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/media/${assetToDelete.id}`);
      setAssets((prev) => prev.filter((a) => a.id !== assetToDelete.id));
      setSuccessMsg(`Video asset for "${assetToDelete.lesson?.title || 'Lesson'}" was successfully deleted.`);
      setAssetToDelete(null);
    } catch (err: any) {
      console.error('Delete error:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to delete video asset.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <InstructorLayout activeView="MEDIA">
      <div className="space-y-6">
        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-rose-800 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-slate-500 hover:text-slate-800 underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-emerald-800 shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button
              onClick={() => setSuccessMsg(null)}
              className="text-slate-500 hover:text-slate-800 underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Header Banner */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100">
                <Video className="w-4 h-4" />
              </div>
              Media & DRM Video Library
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Manage, review and preview encrypted video assets across your courses. All video streams are protected with AES-128 DRM encryption and dynamic forensic watermarking.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchAssets}
              disabled={loading}
              className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl transition-all shadow-2xs hover:text-slate-900 disabled:opacity-50"
              title="Refresh Assets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <a
              href="/instructor/courses"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Course Studio</span>
            </a>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 shrink-0">
              <FileVideo className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Video Assets</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.total}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">DRM Encrypted & Ready</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.ready}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Processing Pipeline</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.processing}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Encrypted Footage</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.totalHours} hrs</h3>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by lesson title, module, or course..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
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

          <div className="flex items-center gap-2 flex-wrap">
            {/* Course Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedCourseFilter}
                onChange={(e) => setSelectedCourseFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Courses ({courseOptions.length})</option>
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All DRM Statuses</option>
                <option value="READY">Ready (Encrypted)</option>
                <option value="PROCESSING">Processing</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
              </select>
            </div>
          </div>
        </div>

        {/* Video Asset Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
              <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
              <p className="text-xs font-bold text-slate-700">Loading Media Library...</p>
              <p className="text-[11px] text-slate-400 mt-1">Retrieving encrypted HLS manifests and key records</p>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="py-16 text-center max-w-md mx-auto px-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 border border-indigo-100">
                <Video className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">No Video Assets Found</h3>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                {assets.length === 0
                  ? 'You have not uploaded any video lectures yet. Navigate to your Course Studio to attach video files to your curriculum.'
                  : 'No video assets matched your search and filter criteria.'}
              </p>
              {assets.length === 0 && (
                <a
                  href="/instructor/courses"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Go to Course Studio</span>
                </a>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Lesson Title</th>
                    <th className="py-3.5 px-4">Course & Module</th>
                    <th className="py-3.5 px-4">Duration</th>
                    <th className="py-3.5 px-4">DRM Protection Status</th>
                    <th className="py-3.5 px-4">Encryption Key ID</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredAssets.map((asset) => {
                    const course = asset.lesson?.module?.course;
                    const moduleName = asset.lesson?.module?.title;

                    return (
                      <tr key={asset.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Lesson Title */}
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                              <Video className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate max-w-xs">
                                {asset.lesson?.title || 'Untitled Lesson'}
                              </p>
                              <span className="text-[10px] text-slate-400 font-mono">
                                ID: {asset.id.slice(0, 12)}...
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Course & Module */}
                        <td className="py-3.5 px-4">
                          <div className="min-w-0 max-w-[200px]">
                            <p className="font-semibold text-slate-800 truncate">
                              {course?.title || 'Unknown Course'}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {moduleName || 'Module'}
                            </p>
                          </div>
                        </td>

                        {/* Duration */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {formatDuration(asset.duration)}
                          </span>
                        </td>

                        {/* DRM Protection Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {asset.status === 'READY' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              DRM Ready
                            </span>
                          ) : asset.status === 'PROCESSING' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              Transcoding
                            </span>
                          ) : asset.status === 'PENDING' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              <Clock className="w-3 h-3" />
                              Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Failed
                            </span>
                          )}
                        </td>

                        {/* Key ID */}
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                          {asset.encryptionKeyId ? (
                            <span className="inline-flex items-center gap-1 text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              <Lock className="w-3 h-3 text-slate-400" />
                              {asset.encryptionKeyId.slice(0, 8)}...
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">None</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Preview Button */}
                            <button
                              onClick={() => setPreviewAsset(asset)}
                              disabled={asset.status !== 'READY'}
                              className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-bold text-xs flex items-center gap-1 transition-all disabled:opacity-40 disabled:pointer-events-none"
                              title="Preview Encrypted Player"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Preview</span>
                            </button>

                            {/* Link to Studio */}
                            {course?.id && (
                              <a
                                href={`/instructor/courses/${course.id}`}
                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                                title="Open Course Builder"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}

                            {/* Delete Button */}
                            <button
                              onClick={() => setAssetToDelete(asset)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Delete Video Asset"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Video Preview Modal */}
        {previewAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-indigo-600 rounded-lg text-white">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white line-clamp-1">
                      {previewAsset.lesson?.title || 'Video Player Preview'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {previewAsset.lesson?.module?.course?.title} • Dynamic Forensic Watermark Active
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setPreviewAsset(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Player Body */}
              <div className="p-5 overflow-y-auto bg-slate-950 flex flex-col items-center justify-center">
                <div className="w-full max-w-3xl">
                  <ProtectedPlayer
                    videoAssetId={previewAsset.id}
                    lessonId={previewAsset.lessonId}
                  />
                </div>
              </div>

              {/* Modal Footer / Asset Metadata */}
              <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-4">
                  <span>
                    <strong className="text-slate-900">Duration:</strong> {formatDuration(previewAsset.duration)}
                  </span>
                  <span>
                    <strong className="text-slate-900">DRM Status:</strong>{' '}
                    <span className="text-emerald-600 font-bold">{previewAsset.status}</span>
                  </span>
                  {previewAsset.encryptionKeyId && (
                    <span>
                      <strong className="text-slate-900">Key ID:</strong>{' '}
                      <code className="text-[11px] font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                        {previewAsset.encryptionKeyId.slice(0, 16)}...
                      </code>
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setPreviewAsset(null)}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {assetToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Delete Video Asset?</h3>
                  <p className="text-xs text-slate-500 mt-0.5">This action cannot be undone.</p>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
                <p>
                  <strong className="text-slate-900">Lesson:</strong> {assetToDelete.lesson?.title}
                </p>
                <p>
                  <strong className="text-slate-900">Course:</strong>{' '}
                  {assetToDelete.lesson?.module?.course?.title}
                </p>
                <p className="text-[11px] text-slate-500 mt-2">
                  Deleting this video asset removes encrypted segments and playback keys associated with this lesson.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setAssetToDelete(null)}
                  disabled={deleting}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={deleting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                >
                  {deleting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{deleting ? 'Deleting...' : 'Delete Asset'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </InstructorLayout>
  );
};

export default InstructorMediaLibrary;
