
import React, { useState, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { Chapter, QuizSection } from '../types';
import { DB } from '../services/db';

interface QuizEngineProps {
  chapter: Chapter;
  onClose: () => void;
  mode: 'practice' | 'test';
  lastMarks: number;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

const QuizEngine: React.FC<QuizEngineProps> = ({ 
  chapter, 
  onClose, 
  mode, 
  lastMarks,
  isDarkMode,
  onToggleDarkMode 
}) => {
  const [status, setStatus] = useState<'loading' | 'active' | 'result' | 'error'>('loading');
  const [sections, setSections] = useState<QuizSection[]>([]);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    generateInitialQuestions();
  }, [chapter]);

  const generateInitialQuestions = async () => {
    setStatus('loading');
    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) {
        throw new Error("Exam Server: API Key missing. Please ensure system environment is properly configured.");
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Generate 10 high-quality NEET MCQs for: "${chapter.name}".
      Subject: Biology/Science. Difficulty: ${lastMarks > 550 ? 'Hard' : 'Standard'}.
      Include: 1 correct option (0-3), 3 distractors, and an explanation starting with 'DR MAM Logic:'.
      Format: JSON array of objects with question, options, correctAnswer, and explanation.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.INTEGER },
                explanation: { type: Type.STRING }
              },
              required: ["question", "options", "correctAnswer", "explanation"]
            }
          }
        }
      });

      const data = JSON.parse(response.text || "[]");
      if (!data || data.length === 0) throw new Error("Server generated empty question set.");
      
      setSections([{ title: "Section 1: Core Fundamentals", questions: data }]);
      setStatus('active');
    } catch (err: any) {
      console.error("Quiz Error:", err);
      setErrorMsg(err.message || "Failed to link with AI server.");
      setStatus('error');
    }
  };

  const handleAnswer = (idx: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(idx);
    if (idx === sections[activeSectionIndex].questions[currentQuestionIndex].correctAnswer) {
      setScore(s => s + 1);
    }
  };

  const handleNext = () => {
    const isLastInSec = currentQuestionIndex === sections[activeSectionIndex].questions.length - 1;
    if (!isLastInSec) {
      setCurrentQuestionIndex(prev => prev + 1);
      setSelectedAnswer(null);
    } else {
      DB.saveExamResult({
        chapterId: chapter.id,
        score: score,
        total: 10,
        timestamp: new Date().toISOString()
      });
      setStatus('result');
    }
  };

  const ButtonDecoration = () => (
    <>
      <div className="absolute top-1.5 left-1.5 w-1 h-1 bg-current opacity-20 rounded-full"></div>
      <div className="absolute top-1.5 right-1.5 w-1 h-1 bg-current opacity-20 rounded-full"></div>
      <div className="absolute bottom-1.5 left-1.5 w-1 h-1 bg-current opacity-20 rounded-full"></div>
      <div className="absolute bottom-1.5 right-1.5 w-1 h-1 bg-current opacity-20 rounded-full"></div>
    </>
  );

  if (status === 'loading') {
    return (
      <div className="fixed inset-0 z-[200] bg-white dark:bg-slate-950 flex flex-col items-center justify-center p-10 text-center transition-colors">
        <div className="w-20 h-20 border-4 border-emerald-100 dark:border-slate-800 border-t-emerald-600 rounded-full animate-spin mb-8"></div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-2 uppercase tracking-tight">Initializing Exam Module</h2>
        <p className="text-slate-500 dark:text-slate-400 font-bold text-xs uppercase tracking-widest">Generating Dynamic MCQs for {chapter.name}...</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="fixed inset-0 z-[200] bg-white dark:bg-slate-950 flex flex-col items-center justify-center p-10 text-center transition-colors">
        <div className="text-6xl mb-6">🛰️</div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-4 uppercase tracking-tight">Sync Disrupted</h2>
        <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-sm font-medium">{errorMsg}</p>
        <div className="flex gap-4">
          <button onClick={onClose} className="px-8 py-4 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-2xl font-black uppercase text-xs tracking-widest">Go Back</button>
          <button onClick={generateInitialQuestions} className="px-8 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-emerald-200">Retry Link</button>
        </div>
      </div>
    );
  }

  if (status === 'result') {
    const perc = (score / 10) * 100;
    return (
      <div className="fixed inset-0 z-[200] bg-white dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-y-auto transition-colors">
        <div className="max-w-md w-full">
          <div className="text-8xl mb-8">{perc >= 80 ? '👑' : '📚'}</div>
          <h2 className="text-4xl font-black text-slate-900 dark:text-slate-100 mb-2 tracking-tight">Exam Complete</h2>
          <p className="text-slate-400 dark:text-slate-500 font-black text-[10px] uppercase tracking-[0.3em] mb-12">{chapter.name}</p>
          
          <div className="grid grid-cols-2 gap-4 mb-12">
            <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 transition-colors">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Score</div>
              <div className="text-3xl font-black text-emerald-600">{score}/10</div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 transition-colors">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Efficiency</div>
              <div className="text-3xl font-black text-slate-900 dark:text-slate-100">{perc}%</div>
            </div>
          </div>

          <button onClick={onClose} className="relative w-full py-5 bg-emerald-600 text-white rounded-[1.5rem] font-black text-xl hover:bg-emerald-700 transition shadow-2xl shadow-emerald-100 dark:shadow-none uppercase tracking-widest">
            <ButtonDecoration />
            Finish & Return
          </button>
        </div>
      </div>
    );
  }

  const currentQ = sections[activeSectionIndex].questions[currentQuestionIndex];
  const qNum = currentQuestionIndex + 1;

  return (
    <div className="fixed inset-0 z-[200] bg-white dark:bg-slate-950 flex flex-col transition-colors duration-300">
      {/* Quiz Header with Theme Toggle */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-6 md:px-12 py-5 flex justify-between items-center transition-colors">
        <div className="flex items-center gap-4">
          <button 
            onClick={onClose} 
            className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-red-500 rounded-xl transition-all hover:scale-105 active:scale-95"
            title="Exit Session"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
          <div>
            <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-500 uppercase tracking-widest block mb-0.5">Chapter Practice</span>
            <h3 className="font-black text-slate-900 dark:text-slate-100 text-lg md:text-xl truncate max-w-[150px] md:max-w-sm">{chapter.name}</h3>
          </div>
        </div>

        <div className="flex items-center gap-4 md:gap-8">
          {/* Active Mode Theme Toggle */}
          <button 
            onClick={onToggleDarkMode}
            className="w-12 h-12 flex items-center justify-center rounded-2xl bg-slate-50 dark:bg-slate-800 text-xl shadow-sm border border-slate-100 dark:border-slate-700 hover:scale-110 active:scale-95 transition-all"
            aria-label="Toggle Exam Theme"
            title={isDarkMode ? "Switch to White Mode" : "Switch to Dark Mode"}
          >
            {isDarkMode ? '🌞' : '🌙'}
          </button>

          <div className="flex flex-col items-end">
            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">Current Progress</span>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mono">
              {qNum.toString().padStart(2, '0')} <span className="text-slate-200 dark:text-slate-700 text-xl">/</span> 10
            </div>
          </div>
        </div>
      </div>

      {/* Question Main Display - Pure White by default */}
      <div className="flex-1 overflow-y-auto p-6 md:p-12 bg-white dark:bg-slate-950 transition-colors">
        <div className="max-w-3xl mx-auto py-4 md:py-8">
          <div className="bg-white dark:bg-slate-900 p-10 md:p-14 rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.05)] dark:shadow-none border border-slate-50 dark:border-slate-800 mb-8 relative transition-all duration-300">
            <div className="absolute top-10 left-0 w-1.5 h-12 bg-emerald-500 rounded-r-full"></div>
            <h4 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 leading-tight mb-12 tracking-tight">
              {currentQ.question}
            </h4>
            
            <div className="space-y-4">
              {currentQ.options.map((opt, idx) => (
                <button 
                  key={idx} 
                  onClick={() => handleAnswer(idx)} 
                  className={`relative w-full p-6 md:p-7 rounded-[2rem] border-2 text-left transition-all flex items-center gap-6 ${
                    selectedAnswer === null 
                      ? 'border-slate-100 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-800/20 hover:border-emerald-200 dark:hover:border-emerald-700 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10' 
                      : idx === currentQ.correctAnswer 
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-900 dark:text-emerald-400' 
                        : selectedAnswer === idx 
                          ? 'border-red-500 bg-red-50 dark:bg-red-900/20 text-red-900 dark:text-red-400' 
                          : 'opacity-30 grayscale pointer-events-none'
                  }`}
                >
                  <span className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center font-black text-lg transition-all ${
                    selectedAnswer === idx ? 'bg-current text-white shadow-lg' : 'bg-white dark:bg-slate-700 border border-slate-100 dark:border-slate-600 text-slate-500 dark:text-slate-300'
                  }`}>
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="font-bold text-lg md:text-xl leading-snug">{opt}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedAnswer !== null && (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-8 md:p-10 rounded-[2.5rem] border border-emerald-100 dark:border-emerald-900/30 animate-in fade-in slide-in-from-top-4 transition-all duration-300">
               <div className="flex items-center gap-3 mb-5">
                  <span className="bg-emerald-600 text-white px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md">DR MAM Insight</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Module Feedback</span>
               </div>
               <p className="text-slate-700 dark:text-slate-400 text-lg md:text-xl font-bold italic leading-relaxed">{currentQ.explanation}</p>
            </div>
          )}
        </div>
      </div>

      {/* Quiz Footer Action Bar */}
      <div className="p-8 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-center shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.05)] transition-colors">
        <button 
          onClick={handleNext} 
          disabled={selectedAnswer === null} 
          className={`relative w-full max-w-3xl py-6 rounded-[1.5rem] font-black text-xl transition-all uppercase tracking-widest active:scale-[0.98] ${
            selectedAnswer !== null 
              ? 'bg-emerald-600 text-white shadow-2xl shadow-emerald-200 dark:shadow-none hover:bg-emerald-700' 
              : 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-700 cursor-not-allowed'
          }`}
        >
          <ButtonDecoration />
          {qNum === 10 ? 'Finish Exam Session' : 'Save & Next Question'}
        </button>
      </div>
    </div>
  );
};

export default QuizEngine;
