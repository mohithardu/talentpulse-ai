import React, { useState } from 'react';
import { DEFAULT_INTERVIEW_QUESTIONS } from '../../lib/starInterview';
import { callGeminiApi } from '../../lib/geminiClient';
import {
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Mic,
  MicOff,
  Sparkles,
  Zap
} from 'lucide-react';

interface MockInterviewCoachProps {
  geminiKey?: string;
}

export const MockInterviewCoach: React.FC<MockInterviewCoachProps> = ({ geminiKey = '' }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ text: string; fromCache: boolean; modelUsed: string } | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [listening, setListening] = useState(false);

  const currentQuestion = DEFAULT_INTERVIEW_QUESTIONS[selectedIdx];

  const handleEvaluateWithAi = async () => {
    if (!userAnswer.trim()) return;
    setEvaluating(true);
    const prompt = [
      `Evaluate this interview candidate's STAR response for the question: "${currentQuestion.question}".`,
      `CANDIDATE RESPONSE: "${userAnswer}"`,
      `Give specific, honest STAR scoring (Situation, Task, Action, Result) and 2 concrete improvements using plain human English.`
    ].join('\n');

    const res = await callGeminiApi(prompt, {
      namespace: 'interview_eval',
      apiKey: geminiKey,
      temperature: 0.25
    });

    setAiFeedback({
      text: res.text,
      fromCache: res.fromCache,
      modelUsed: res.modelUsed
    });
    setEvaluating(false);
  };

  const toggleMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec || listening) {
      setListening(false);
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec: any = new (SpeechRec as any)();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-IN';
      rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setUserAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header matching NextHire /ai-interview-coach */}
      <section className="nh-hero-gradient rounded-[28px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#e3e7e7]/60">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f766e]">Pro Plan</span>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] text-[#1a3338]">
            AI Interview Coach
          </h1>
          <p className="text-xs sm:text-sm text-[#5b6b70] mt-1">
            Practice STAR answers with live browser speech transcription and cached Gemini AI grading.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleMic}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-colors ${
            listening
              ? 'bg-[#b42318] text-white'
              : 'bg-[#1a3338] hover:bg-[#244148] text-white'
          }`}
        >
          {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#0fddcc]" />}
          <span>{listening ? 'Stop Mic' : 'Voice Transcribe Answer'}</span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Bank */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#eef1f1]">
            <h3 className="text-sm font-semibold text-[#1a3338] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#0f766e]" />
              <span>Interview Bank (STAR)</span>
            </h3>
            <span className="text-xs font-mono text-[#5b6b70]">{DEFAULT_INTERVIEW_QUESTIONS.length} Questions</span>
          </div>

          <div className="space-y-2">
            {DEFAULT_INTERVIEW_QUESTIONS.map((q, idx) => (
              <button
                type="button"
                key={q.id}
                onClick={() => {
                  setSelectedIdx(idx);
                  setShowSample(false);
                  setAiFeedback(null);
                  setUserAnswer('');
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-2 text-xs ${
                  selectedIdx === idx
                    ? 'bg-[#f4f6f6] border-[#1a3338] text-[#0a1217]'
                    : 'bg-white border-[#e3e7e7] text-[#5b6b70] hover:bg-[#f4f6f6]/60'
                }`}
              >
                <div className="space-y-1">
                  <span className="px-2 py-0.5 rounded-full bg-[#eef3fb] text-[#1e4f8a] text-[10px] font-semibold">
                    {q.category}
                  </span>
                  <div className="font-medium leading-relaxed text-[#0a1217]">{q.question}</div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 mt-1 text-[#8a979b]" />
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Coach Arena */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#e3e7e7] p-6 space-y-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f766e]">
              {currentQuestion.category} Question
            </span>
            <h2 className="text-[17px] font-semibold text-[#1a3338] mt-1 leading-snug">
              {currentQuestion.question}
            </h2>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-[#5b6b70]">
              <span>Your Response (Situation · Task · Action · Result)</span>
              <span>{userAnswer.length} chars</span>
            </div>
            <textarea
              rows={5}
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Type or voice-transcribe your answer here using the STAR method..."
              className="w-full rounded-xl border border-[#e3e7e7] bg-[#f4f6f6]/40 p-3.5 text-xs text-[#0a1217] placeholder:text-[#8a979b] focus:outline-none focus:border-[#1a3338]"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!userAnswer.trim() || evaluating}
              onClick={handleEvaluateWithAi}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] disabled:bg-[#8a979b]/40 text-white text-xs font-medium transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0fddcc]" />
              <span>{evaluating ? 'Grading...' : 'Evaluate Answer with AI'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSample(!showSample)}
              className="px-4 py-2 rounded-full border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-[#1a3338] text-xs font-medium"
            >
              {showSample ? 'Hide Benchmark Answer' : 'Reveal Benchmark STAR Answer'}
            </button>
          </div>

          {aiFeedback && (
            <div className="p-4 rounded-xl bg-[#eef3fb] border border-[#dce8fb] space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#1e4f8a]">
                {aiFeedback.fromCache ? <Zap className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>
                  {aiFeedback.fromCache ? 'Cached AI Feedback (0 tokens)' : `Model: ${aiFeedback.modelUsed}`}
                </span>
              </div>
              <p className="text-[#0a1217] whitespace-pre-wrap leading-relaxed">{aiFeedback.text}</p>
            </div>
          )}

          {showSample && (
            <div className="p-5 rounded-xl bg-[#e3f6ec]/50 border border-[#d3f3df] space-y-3 text-xs animate-fadeIn">
              <h4 className="font-semibold text-[#14532d] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Verified High-Scoring STAR Model Response</span>
              </h4>
              <div className="space-y-2 text-[#0a1217]">
                <div><span className="font-semibold text-[#0f766e]">Situation: </span>{currentQuestion.idealSituation}</div>
                <div><span className="font-semibold text-[#1e4f8a]">Task: </span>{currentQuestion.idealTask}</div>
                <div><span className="font-semibold text-[#5b3a99]">Action: </span>{currentQuestion.idealAction}</div>
                <div><span className="font-semibold text-[#14532d]">Result: </span>{currentQuestion.idealResult}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#fcdcd8]/60 border border-[#fcdcd8] flex items-start gap-2 text-[#8a1c13] text-[11.5px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span><strong>Common Red Flag:</strong> {currentQuestion.commonPitfalls}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
