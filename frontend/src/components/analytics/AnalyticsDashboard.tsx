import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface AnalyticsData {
  courseId: string;
  courseTitle: string;
  enrollmentCount: number;
  completedStudentCount: number;
  completionRate: number;
  dropOffAnalysis: Array<{
    lessonId: string;
    title: string;
    orderIndex: number;
    averageWatchPercentage: number;
  }>;
  quizDifficultyIndex: Array<{
    quizId: string;
    lessonTitle: string;
    totalAttempts: number;
    passRatePercentage: number;
    mostFailedQuestions: Array<{
      questionId: string;
      prompt: string;
      failureRatePercentage: number;
    }>;
  }>;
}

export const AnalyticsDashboard: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await api.get(`/analytics/courses/${courseId}`);
        setData(res.data.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load course analytics');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, [courseId]);

  if (loading) return <div className="p-6 text-center text-slate-500 animate-pulse">Loading analytics data...</div>;
  if (error) return <div className="p-6 text-center text-rose-600 font-medium">{error}</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Enrolled Students</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{data.enrollmentCount}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Completed Students</p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-2">{data.completedStudentCount}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Overall Completion Rate</p>
          <div className="flex items-center gap-3 mt-2">
            <p className="text-3xl font-extrabold text-indigo-600">{data.completionRate}%</p>
            <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, data.completionRate)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Video Drop-off Analysis */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900">Video Watch Retention & Drop-off Analysis</h3>
        {data.dropOffAnalysis.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No video lessons tracked yet.</p>
        ) : (
          <div className="space-y-3">
            {data.dropOffAnalysis.map((item) => (
              <div key={item.lessonId} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700">{item.orderIndex}. {item.title}</span>
                  <span className="text-slate-500">{item.averageWatchPercentage}% avg watch time</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.averageWatchPercentage >= 80
                        ? 'bg-emerald-500'
                        : item.averageWatchPercentage >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, item.averageWatchPercentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quiz Difficulty Index */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900">Quiz Pass Rates & Hardest Questions</h3>
        {data.quizDifficultyIndex.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No quizzes attached to this course.</p>
        ) : (
          <div className="space-y-4">
            {data.quizDifficultyIndex.map((quiz) => (
              <div key={quiz.quizId} className="p-4 bg-slate-50 rounded-xl space-y-3 border border-slate-100">
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-bold text-slate-800">{quiz.lessonTitle}</h4>
                  <span className="px-2.5 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-extrabold">
                    {quiz.passRatePercentage}% Pass Rate ({quiz.totalAttempts} attempts)
                  </span>
                </div>

                {quiz.mostFailedQuestions.length > 0 && (
                  <div className="space-y-1.5 pl-2 border-l-2 border-rose-300">
                    <p className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">Most Missed Questions:</p>
                    {quiz.mostFailedQuestions.map((q) => (
                      <div key={q.questionId} className="text-xs text-slate-600 flex justify-between">
                        <span className="truncate max-w-md">• {q.prompt}</span>
                        <span className="font-bold text-rose-600">{q.failureRatePercentage}% fail rate</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
