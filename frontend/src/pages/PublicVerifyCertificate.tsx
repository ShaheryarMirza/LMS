import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CheckCircle2, XCircle, Award, ShieldCheck } from 'lucide-react';

interface VerificationData {
  isValid: boolean;
  credentialId: string;
  studentName: string;
  courseTitle: string;
  instructorName: string;
  issuedAt: string;
}

export const PublicVerifyCertificate: React.FC<{ credentialId: string }> = ({ credentialId }) => {
  const [data, setData] = useState<VerificationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get(`/certificates/verify/${credentialId}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Certificate verification failed'))
      .finally(() => setLoading(false));
  }, [credentialId]);

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full p-8 space-y-6 text-center">
        {loading ? (
          <p className="text-slate-500 font-medium animate-pulse">Verifying credential against registry...</p>
        ) : error || !data ? (
          <div className="space-y-4">
            <XCircle className="w-16 h-16 text-rose-500 mx-auto" />
            <h2 className="text-2xl font-bold text-slate-900">Credential Not Found</h2>
            <p className="text-sm text-slate-500">{error || 'The certificate credential ID is invalid or has expired.'}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mx-auto shadow-inner">
              <ShieldCheck className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-widest rounded-full border border-emerald-200">
                OFFICIALLY VERIFIED CREDENTIAL
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-2">Authentic Certificate</h2>
              <p className="text-xs text-slate-500 font-mono">Credential ID: {data.credentialId}</p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3 text-left">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Recipient Student</p>
                <p className="text-lg font-extrabold text-slate-900">{data.studentName}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Course Title</p>
                <p className="text-base font-bold text-indigo-600">{data.courseTitle}</p>
              </div>
              <div className="flex justify-between text-xs border-t border-slate-200 pt-3">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Instructor</p>
                  <p className="font-semibold text-slate-700">{data.instructorName}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Issue Date</p>
                  <p className="font-semibold text-slate-700">{new Date(data.issuedAt).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
