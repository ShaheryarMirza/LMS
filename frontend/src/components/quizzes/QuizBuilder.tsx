import React, { useState } from 'react';
import { api } from '../../services/api';
import { Plus, Trash2, CheckCircle2, HelpCircle, Save, X } from 'lucide-react';

interface OptionInput {
  text: string;
  isCorrect: boolean;
}

interface QuestionInput {
  prompt: string;
  points: number;
  options: OptionInput[];
}

interface QuizBuilderProps {
  lessonId: string;
  onClose: () => void;
  onCreated: () => void;
}

export const QuizBuilder: React.FC<QuizBuilderProps> = ({ lessonId, onClose, onCreated }) => {
  const [title, setTitle] = useState('');
  const [passingScore, setPassingScore] = useState<number>(10);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number | undefined>(15);
  const [questions, setQuestions] = useState<QuestionInput[]>([
    {
      prompt: '',
      points: 5,
      options: [
        { text: '', isCorrect: true },
        { text: '', isCorrect: false },
      ],
    },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        prompt: '',
        points: 5,
        options: [
          { text: '', isCorrect: true },
          { text: '', isCorrect: false },
        ],
      },
    ]);
  };

  const handleRemoveQuestion = (qIdx: number) => {
    if (questions.length === 1) return;
    setQuestions(questions.filter((_, idx) => idx !== qIdx));
  };

  const handleAddOption = (qIdx: number) => {
    const updated = [...questions];
    updated[qIdx].options.push({ text: '', isCorrect: false });
    setQuestions(updated);
  };

  const handleRemoveOption = (qIdx: number, oIdx: number) => {
    if (questions[qIdx].options.length <= 2) return;
    const updated = [...questions];
    updated[qIdx].options = updated[qIdx].options.filter((_, idx) => idx !== oIdx);
    setQuestions(updated);
  };

  const handleSetCorrectOption = (qIdx: number, oIdx: number) => {
    const updated = [...questions];
    updated[qIdx].options.forEach((opt, idx) => {
      opt.isCorrect = idx === oIdx;
    });
    setQuestions(updated);
  };

  const handleOptionTextChange = (qIdx: number, oIdx: number, text: string) => {
    const updated = [...questions];
    updated[qIdx].options[oIdx].text = text;
    setQuestions(updated);
  };

  const handlePromptChange = (qIdx: number, prompt: string) => {
    const updated = [...questions];
    updated[qIdx].prompt = prompt;
    setQuestions(updated);
  };

  const handlePointsChange = (qIdx: number, points: number) => {
    const updated = [...questions];
    updated[qIdx].points = points;
    setQuestions(updated);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return alert('Please enter a quiz title.');

    // Validate that every question has non-empty prompts and options
    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].prompt.trim()) {
        return alert(`Question ${i + 1} prompt cannot be empty.`);
      }
      if (!questions[i].options.some((o) => o.isCorrect)) {
        return alert(`Question ${i + 1} must have at least one correct option selected.`);
      }
    }

    setSubmitting(true);
    try {
      // 1. Create Quiz attached to lesson
      const quizRes = await api.post('/quizzes', {
        lessonId,
        title,
        passingScore,
        timeLimitMinutes: timeLimitMinutes || undefined,
      });

      const quizId = quizRes.data.data.id;

      // 2. Add Questions & Options in bulk
      await api.post(`/quizzes/${quizId}/questions`, {
        questions,
      });

      alert('Quiz created successfully!');
      onCreated();
      onClose();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl my-8 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-indigo-400" />
            <h2 className="text-xl font-bold">Quiz Authoring Builder</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* General Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">Quiz Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Midterm Assessment: Module 1"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">Passing Score (pts)</label>
              <input
                type="number"
                min={1}
                value={passingScore}
                onChange={(e) => setPassingScore(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">Time Limit (mins)</label>
              <input
                type="number"
                min={1}
                placeholder="Optional"
                value={timeLimitMinutes || ''}
                onChange={(e) => setTimeLimitMinutes(e.target.value ? parseInt(e.target.value, 10) : undefined)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Question List */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Questions ({questions.length})</h3>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Question</span>
              </button>
            </div>

            {questions.map((q, qIdx) => (
              <div key={qIdx} className="p-5 rounded-xl border border-slate-200 bg-white shadow-sm space-y-4 relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Question #{qIdx + 1}</span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-500">Points:</span>
                      <input
                        type="number"
                        min={1}
                        value={q.points}
                        onChange={(e) => handlePointsChange(qIdx, parseInt(e.target.value, 10))}
                        className="w-16 px-2 py-1 text-xs rounded border border-slate-300 text-center font-bold"
                      />
                    </div>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(qIdx)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Question prompt or stem..."
                  value={q.prompt}
                  onChange={(e) => handlePromptChange(qIdx, e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm font-medium"
                />

                {/* Options List */}
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-semibold text-slate-500 block">Multiple Choice Options (Select radio for correct answer)</span>
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleSetCorrectOption(qIdx, oIdx)}
                        className={`p-1.5 rounded-lg border transition-all ${
                          opt.isCorrect ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-slate-100 text-slate-400 border-slate-300 hover:bg-slate-200'
                        }`}
                        title={opt.isCorrect ? 'Correct Answer' : 'Mark as Correct'}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        placeholder={`Option ${oIdx + 1} text...`}
                        value={opt.text}
                        onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                        className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                      />
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(qIdx, oIdx)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleAddOption(qIdx)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 pt-1 block"
                  >
                    + Add Option
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-lg shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? 'Saving Quiz...' : 'Save & Publish Quiz'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
