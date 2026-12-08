import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FileText, Download, Upload, Plus, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface CourseResource {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  createdAt: string;
}

interface ResourceListProps {
  lessonId: string;
}

export const ResourceList: React.FC<ResourceListProps> = ({ lessonId }) => {
  const { user } = useAuth();
  const [resources, setResources] = useState<CourseResource[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const fetchResources = () => {
    setLoading(true);
    api.get(`/lessons/${lessonId}/resources`)
      .then((res) => setResources(res.data.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchResources();
  }, [lessonId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      await api.post(`/lessons/${lessonId}/resources`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelectedFile(null);
      fetchResources();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to upload resource file.');
    } finally {
      setUploading(false);
    }
  };

  const isInstructorOrAdmin = user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN';

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          <span>Lesson Resources & Downloads</span>
        </h3>
      </div>

      {/* Upload Form for Instructors */}
      {isInstructorOrAdmin && (
        <form onSubmit={handleUpload} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
          <input
            type="file"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
          />
          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Attach File'}</span>
          </button>
        </form>
      )}

      {/* Resource List */}
      {loading ? (
        <p className="text-xs text-slate-500 animate-pulse">Loading resources...</p>
      ) : resources.length === 0 ? (
        <p className="text-xs text-slate-400 italic">No downloadable files attached to this lesson.</p>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {resources.map((res) => (
            <div key={res.id} className="p-3.5 bg-white hover:bg-slate-50/80 transition-all flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{res.fileName}</p>
                  <span className="text-[11px] text-slate-400">{res.fileType}</span>
                </div>
              </div>

              <a
                href={res.fileUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
