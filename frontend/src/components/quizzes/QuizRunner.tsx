import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Clock, CheckCircle2, XCircle, Award, AlertTriangle, ArrowRight, AlertOctagon, Grid } from 'lucide-react';

interface Option {
  id: string;
  text: string;
}

interface Question {
  id: string;
  prompt: string;
  points: number;
  type?: 'MCQ_SINGLE' | 'MCQ_MULTI' | 'TRUE_FALSE';
  options: Option[];
}

interface Quiz {
  id: string;
  title: string;
  passingScore: number;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  attemptsRemaining: number;
  questions: Question[];
}

interface AttemptResult {
  attemptId: string;
  score: number;
  maxScore: number;
  percentage: number;
  passingScore: number;
  passed: boolean;
  tabSwitchCount?: number;
  breakdown: Array<{
    questionId: string;
    prompt: string;
    selectedOptionIds: string[];
    correctOptionIds: string[];
    isCorrect: boolean;
    pointsEarned: number;
    maxPoints: number;
  }>;
}

interface QuizRunnerProps {
  quizId: string;
  onFinish?: () => void;
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({ quizId, onFinish }) => {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Store array of selected option IDs per question
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  // Proctoring tab switch counter
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [showBlurWarning, setShowBlurWarning] = useState<boolean>(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api.get(`/quizzes/${quizId}`)
      .then((res) => {
        const quizData = res.data.data;
        setQuiz(quizData);
        if (quizData.timeLimitMinutes) {
          setTimeLeft(quizData.timeLimitMinutes * 60);
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load quiz details.');
      })
      .finally(() => setLoading(false));
  }, [quizId]);

  // Tab switch proctoring detection
  useEffect(() => {
    if (result) return;
    const handleBlur = () => {
      setTabSwitchCount((prev) => prev + 1);
      setShowBlurWarning(true);
    };

    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [result]);

  // Timer countdown handler
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || result) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev !== null && prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev !== null ? prev - 1 : null;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, result]);

  const handleSelectOption = (question: Question, optionId: string) => {
    if (result) return;
    const current = selectedAnswers[question.id] || [];

    if (question.type === 'MCQ_MULTI') {
      // Toggle selection
      if (current.includes(optionId)) {
        setSelectedAnswers((prev) => ({
          ...prev,
          [question.id]: current.filter((id) => id !== optionId),
        }));
      } else {
        setSelectedAnswers((prev) => ({
          ...prev,
          [question.id]: [...current, optionId],
        }));
      }
    } else {
      // Single choice
      setSelectedAnswers((prev) => ({
        ...prev,
        [question.id]: [optionId],
      }));
    }
  };

  const handleSubmit = async () => {
    if (!quiz || submitting || result) return;
    setSubmitting(true);

    const answersPayload = Object.entries(selectedAnswers).map(([questionId, optionIds]) => ({
      questionId,
      selectedOptionIds: optionIds,
      selectedOptionId: optionIds[0],
    }));

    try {
      const res = await api.post(`/quizzes/${quizId}/submit`, {
        answers: answersPayload,
        tabSwitchCount,
      });
      setResult(res.data.data);
      if (onFinish) onFinish();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const scrollToQuestion = (id: string) => {
    const el = document.getElementById(`q-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl shadow-xs border border-slate-200">
        <p className="text-slate-500 animate-pulse font-medium">Loading assessment module...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="p-6 bg-white rounded-2xl shadow-xs border border-slate-200 text-rose-600 flex items-center gap-3">
        <AlertTriangle className="w-6 h-6 shrink-0" />
        <span>{error || 'Quiz not found.'}</span>
      </div>
    );
  }

  const currentAttemptNumber = quiz.maxAttempts - quiz.attemptsRemaining + (result ? 0 : 1);

  // Timer urgency styling helper
  const getTimerBadgeStyle = () => {
    if (timeLeft === null) return '';
    if (timeLeft < 60) {
      return 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-bounce font-black';
    }
    if (timeLeft < 300) {
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse font-bold';
    }
    return 'bg-slate-800 text-amber-400 border-slate-700';
  };

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden relative">
      {/* Tab Switch Blur Warning Popup */}
      {showBlurWarning && !result && (
        <div className="p-3 bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>Proctoring Warning: Browser tab switch detected! Infractions recorded: {tabSwitchCount}</span>
          </div>
          <button onClick={() => setShowBlurWarning(false)} className="text-xs underline font-black">
            Dismiss
          </button>
        </div>
      )}

      {/* Quiz Header */}
      <div className="bg-slate-900 text-white p-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">Lesson Assessment</span>
            <span className="px-2 py-0.5 bg-indigo-900/60 text-indigo-200 text-[10px] font-bold rounded border border-indigo-700/50">
              Attempt {Math.min(currentAttemptNumber, quiz.maxAttempts)} of {quiz.maxAttempts}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-0.5">{quiz.title}</h2>
        </div>

        {timeLeft !== null && !result && (
          <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border font-mono text-sm transition-all ${getTimerBadgeStyle()}`}>
            <Clock className="w-4 h-4 shrink-0" />
            <span>Time Remaining: <strong className="font-bold">{formatTime(timeLeft)}</strong></span>
          </div>
        )}
      </div>

      {/* Question Navigation Matrix (Only during assessment) */}
      {!result && quiz.questions.length > 0 && (
        <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Grid className="w-3.5 h-3.5 text-indigo-600" />
            <span>Question Matrix Navigation:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {quiz.questions.map((q, idx) => {
              const isAnswered = (selectedAnswers[q.id] || []).length > 0;
              return (
                <button
                  key={q.id}
                  onClick={() => scrollToQuestion(q.id)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all border ${
                    isAnswered
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                  title={`Jump to Question ${idx + 1} (${isAnswered ? 'Answered' : 'Pending'})`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quiz Result View */}
      {result ? (
        <div className="p-6 space-y-6">
          <div className={`p-6 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-6 ${result.passed ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xs ${result.passed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                {result.passed ? <Award className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
              </div>
              <div>
                <h3 className="text-xl font-bold">{result.passed ? 'Passed Assessment!' : 'Assessment Failed'}</h3>
                <p className="text-sm opacity-80 mt-0.5">Passing Score Required: {result.passingScore} pts</p>
                {result.tabSwitchCount !== undefined && result.tabSwitchCount > 0 && (
                  <p className="text-xs font-bold text-amber-700 mt-1">
                    Tab Switches Recorded: {result.tabSwitchCount}
                  </p>
                )}
              </div>
            </div>

            <div className="text-right sm:border-l sm:pl-6 border-slate-300">
              <div className="text-3xl font-extrabold">{result.score} / {result.maxScore} <span className="text-base font-normal">pts</span></div>
              <div className="text-sm font-semibold opacity-90">{result.percentage}% Total Score</div>
            </div>
          </div>

          {/* Breakdown Section */}
          <div className="space-y-4">
            <h4 className="font-bold text-slate-800 text-base">Question Feedback Breakdown</h4>
            {result.breakdown.map((item, idx) => (
              <div key={item.questionId} className={`p-4 rounded-xl border ${item.isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    {item.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-slate-900 text-sm">{idx + 1}. {item.prompt}</p>
                      <span className="text-xs text-slate-500 mt-1 block">Points: {item.pointsEarned} / {item.maxPoints}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Questions Form */
        <div className="p-6 space-y-6">
          {quiz.questions.map((q, idx) => {
            const isMulti = q.type === 'MCQ_MULTI';
            const selectedSet = new Set(selectedAnswers[q.id] || []);

            return (
              <div id={`q-${q.id}`} key={q.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                    Question {idx + 1} ({q.points} pt) {isMulti && '• Select ALL correct options'}
                  </span>
                  {selectedSet.size > 0 && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                      Answered
                    </span>
                  )}
                </div>
                <p className="font-medium text-slate-900 text-base">{q.prompt}</p>

                <div className="space-y-2 pt-2">
                  {q.options.map((opt) => {
                    const isSelected = selectedSet.has(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(q, opt.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between text-sm font-medium ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span>{opt.text}</span>
                        <div className={`w-4 h-4 flex items-center justify-center border ${isMulti ? 'rounded' : 'rounded-full'} ${isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}>
                          {isSelected && (isMulti ? <span className="text-white font-bold text-[10px]">✓</span> : <div className="w-1.5 h-1.5 rounded-full bg-white" />)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="pt-4 flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <span>{submitting ? 'Submitting Answers...' : 'Submit Assessment'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

