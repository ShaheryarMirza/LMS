import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface CertificateData {
  id: string;
  credentialId: string;
  issuedAt: string;
  qrCodeUrl: string;
  user: { fullName: string; email: string };
  course: { title: string };
}

export const CertificateView: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [cert, setCert] = useState<CertificateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCert = async () => {
      try {
        const res = await api.get(`/courses/${courseId}/certificate`);
        setCert(res.data.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Certificate not available yet');
      } finally {
        setLoading(false);
      }
    };
    fetchCert();
  }, [courseId]);

  if (loading) return <div className="p-4 text-center text-slate-400 text-xs">Checking certificate status...</div>;

  if (error || !cert) {
    return (
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs text-center">
        🎓 {error || 'Complete all lessons and quizzes to earn your certificate.'}
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 text-white p-8 rounded-3xl border border-indigo-700/50 shadow-2xl space-y-6 relative overflow-hidden">
      {/* Background Decorative Seals */}
      <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="flex justify-between items-start">
        <div>
          <span className="px-3 py-1 bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase tracking-widest rounded-full border border-amber-400/30">
            OFFICIAL CERTIFICATE OF COMPLETION
          </span>
          <h2 className="text-2xl font-black mt-2 tracking-tight">Verified Credential</h2>
        </div>
        <div className="text-right font-mono text-[11px] text-slate-400">
          ID: {cert.credentialId}
        </div>
      </div>

      <div className="py-4 space-y-2 text-center border-y border-indigo-800/40">
        <p className="text-xs text-indigo-300 uppercase tracking-wider font-semibold">This is to certify that</p>
        <p className="text-3xl font-extrabold text-white tracking-tight">{cert.user.fullName}</p>
        <p className="text-xs text-slate-300">has successfully completed all requirements for the course</p>
        <p className="text-xl font-bold text-amber-400 mt-1">{cert.course.title}</p>
      </div>

      <div className="flex justify-between items-end pt-2 text-xs">
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-bold">Issued Date</p>
          <p className="font-medium text-slate-200">{new Date(cert.issuedAt).toLocaleDateString()}</p>
        </div>

        <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
          <div className="w-10 h-10 bg-white rounded-lg p-1 flex items-center justify-center font-bold text-indigo-950 text-xs">
            QR
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase">Shareable Link</p>
            <a
              href={`/verify/${cert.credentialId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-indigo-300 hover:text-white underline font-mono"
            >
              /verify/{cert.credentialId.slice(0, 14)}...
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
