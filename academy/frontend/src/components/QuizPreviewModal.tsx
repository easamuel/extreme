import React, { useState } from 'react';
import { CheckCircle2, Eye, X } from 'lucide-react';

export interface PreviewQuestion {
  id?: string;
  questionText: string;
  codeSnippet?: string | null;
  optionsJson: string[];
  correctOptionIndex: number;
  points: number;
}

interface QuizPreviewModalProps {
  title: string;
  durationMinutes?: number;
  passingScorePercent?: number;
  questions: PreviewQuestion[];
  onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const QuizPreviewModal: React.FC<QuizPreviewModalProps> = ({
  title,
  durationMinutes = 15,
  passingScorePercent = 70,
  questions,
  onClose,
}) => {
  const [showAnswerKey, setShowAnswerKey] = useState(true);
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#0a192f]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="bg-[#0a192f] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#00ff88]">
              <Eye className="w-3.5 h-3.5" />
              Quiz Preview
            </div>
            <h2 className="text-base font-bold mt-0.5">{title}</h2>
            <div className="text-[11px] text-white/70 mt-0.5">
              {questions.length} Question(s) · {totalPoints} Total Points · {durationMinutes} min · Pass {passingScorePercent}%
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnswerKey((v) => !v)}
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              {showAnswerKey ? 'Hide Answer Key' : 'Show Answer Key'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#f8fafc]">
          {questions.map((q, idx) => (
            <div
              key={q.id || idx}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-bold text-[#0a192f] leading-relaxed">
                  <span className="text-[#00994d] mr-1.5">Q{idx + 1}.</span>
                  {q.questionText}
                </div>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 whitespace-nowrap">
                  {q.points} pts
                </span>
              </div>

              {q.codeSnippet && (
                <pre className="rounded-lg bg-[#0a192f] text-[#00ff88] p-3.5 text-xs font-mono overflow-x-auto">
                  <code>{q.codeSnippet}</code>
                </pre>
              )}

              <div className="grid sm:grid-cols-2 gap-2">
                {q.optionsJson.map((opt, optIdx) => {
                  const isCorrect = optIdx === q.correctOptionIndex;
                  return (
                    <div
                      key={optIdx}
                      className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                        showAnswerKey && isCorrect
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold'
                          : 'border-slate-200 bg-[#f8fafc] text-slate-700'
                      }`}
                    >
                      <span>
                        <strong className="mr-1.5">{OPTION_LETTERS[optIdx] || optIdx + 1}.</strong>
                        {opt}
                      </span>
                      {showAnswerKey && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {questions.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-500">
              No questions added to this quiz yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
