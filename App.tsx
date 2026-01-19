
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UserProfile, AppState, WordCard, QuizQuestion, StudyMode, TestResult, Reward } from './types';
import { initAudio, speakMessage, generateQuizOffline } from './services/geminiService';
import { WORD_BANK } from './constants/wordBank';
import { AICHI_CITIES } from './constants/aichiCities';
import Navigation from './components/Navigation.tsx';

interface ExtendedUserProfile extends UserProfile {
  equippedRewardId: string | null;
  mastery: Record<string, number>; 
}

const REWARDS: Reward[] = [
  { id: 'i1', name: '間違い消しゴム', cost: 100, emoji: '🧼', description: 'ケアレスミスを消し去る魔法。見直し時間が10分増える気がする。' },
  { id: 'i2', name: '合格鉛筆(五角)', cost: 200, emoji: '✏️', description: '五角（合格）の鉛筆。転がらない、落ちない、滑らない。' },
  { id: 'i3', name: '緊張なしソックス', cost: 400, emoji: '🧦', description: '試験会場の寒さと足元の震えを完全ガード。' },
  { id: 'i4', name: '全集中ハチマキ', cost: 800, emoji: '🎗️', description: '装着中、リスニング以外の雑音が一切聞こえなくなる。' },
  { id: 'i5', name: '眠気覚まし強炭酸', cost: 300, emoji: '🥤', description: '一気に目が醒める。深夜2時の勉強に。' },
  { id: 'i6', name: '集中用ヘッドホン', cost: 500, emoji: '🎧', description: '雑音を遮断し、英単語の残響だけを残す不思議な装置。' },
  { id: 'i7', name: 'マークシート専用ペン', cost: 700, emoji: '🖋️', description: '0.1秒早く塗れる。塵も積もれば山となる。' },
  { id: 'i8', name: '本番用アナログ時計', cost: 1000, emoji: '⌚', description: '残り時間を正確に把握できる受験生の相棒。' },
  { id: 'i9', name: '滑らない靴下', cost: 1200, emoji: '⛸️', description: '物理的にも成績的にも「滑らない」。' },
  { id: 'i10', name: '特上カツ丼(夜食)', cost: 1500, emoji: '🍱', description: '「勝つ」ためのエネルギー。深夜のラストスパートに。' },
  { id: 'i11', name: '合格祈願ミサンガ', cost: 1800, emoji: '🧶', description: '切れた時に、君の努力が実を結ぶと言われている。' },
  { id: 'i12', name: '伝説の赤ペン', cost: 2200, emoji: '🖍️', description: '間違いが光って見えるという伝説のペン。' },
  { id: 'i13', name: '入試突破の鍵', cost: 5000, emoji: '🔑', description: '志望校の門をこじ開ける、最終決戦用アイテム。' },
];

const ENCOURAGEMENT_QUOTES = [
  { text: "「限界」を決めているのは、いつだって自分だ。", author: "受験の賢者" },
  { text: "今日、10問解いた者が、明日の1点を掴む。", author: "合格の導き手" },
  { text: "過去問は裏切らない。裏切るのはいつも準備不足だ。", author: "入試の達人" },
  { text: "愛知県の全中学生がライバルだ。だが最大の敵は自分だ。", author: "己の魂" },
  { text: "英語を制する者が、入試を制する。", author: "必勝の軍師" },
  { text: "君の努力を、結果で証明してみせろ。", author: "未来の守護者" },
  { text: "迷ったら、一単語でも多く覚えろ。", author: "英単の神" },
  { text: "本番まであと少し。ここからが勝負だぞ。", author: "不屈の講師" },
  { text: "1点の重みを知る者が、合格を掴み取る。", author: "先人の格言" },
  { text: "苦しいのは、君が前に進んでいる証拠だ。", author: "勇気の伝道師" }
];

const useSoundSystem = () => {
  const audioCtx = useRef<AudioContext | null>(null);
  const initContext = async () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 44100 });
    }
    if (audioCtx.current.state === 'suspended') await audioCtx.current.resume();
    initAudio(); 
    return audioCtx.current;
  };
  const playSE = async (type: 'click' | 'correct' | 'wrong') => {
    try {
      const ctx = await initContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      if (type === 'click') {
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.1);
        osc.start(); osc.stop(now + 0.1);
      } else if (type === 'correct') {
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.exponentialRampToValueAtTime(1046, now + 0.2);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.start(); osc.stop(now + 0.2);
      } else if (type === 'wrong') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, now);
        gain.gain.setValueAtTime(0.1, now); gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(); osc.stop(now + 0.3);
      }
    } catch (e) {}
  };
  return { playSE, initContext };
};

const MasteryStars: React.FC<{ level: number }> = ({ level }) => {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3].map(i => (
        <span key={i} className={`text-[9px] ${i <= level ? 'text-yellow-400' : 'text-zinc-200'}`}>★</span>
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<AppState>('LOGIN');
  const [user, setUser] = useState<ExtendedUserProfile | null>(null);
  const [loginId, setLoginId] = useState('');
  const [nickname, setNickname] = useState('');
  const [selectedCity, setSelectedCity] = useState(AICHI_CITIES[0]);
  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIdx, setCurrentQuizIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [lastAnswerFeedback, setLastAnswerFeedback] = useState<'CORRECT' | 'WRONG' | null>(null);
  const [testHistory, setTestHistory] = useState<TestResult[]>([]);
  const [studyMode, setStudyMode] = useState<StudyMode>('EN_TO_JP');
  const [rankingPeriod, setRankingPeriod] = useState<'DAY' | 'WEEK' | 'MONTH' | 'TOTAL'>('DAY');
  const [sessionCorrectIds, setSessionCorrectIds] = useState<string[]>([]);
  const [learnTab, setLearnTab] = useState<'STAGE' | 'YEAR' | 'THEME'>('STAGE');
  const [filterYear, setFilterYear] = useState<string | null>(null);
  const [filterTheme, setFilterTheme] = useState<string | null>(null);

  const { playSE, initContext } = useSoundSystem();

  const currentQuote = useMemo(() => {
    return ENCOURAGEMENT_QUOTES[Math.floor(Math.random() * ENCOURAGEMENT_QUOTES.length)];
  }, [currentPage]);

  const saveUserData = (updated: ExtendedUserProfile) => {
    setUser(updated);
    try {
      const allUsersStr = localStorage.getItem('aichi_exam_all_users');
      const allUsers = allUsersStr ? JSON.parse(allUsersStr) : {};
      allUsers[updated.id] = updated; 
      localStorage.setItem('aichi_exam_all_users', JSON.stringify(allUsers));
    } catch (e) {}
  };

  const navTo = async (page: AppState) => {
    await initContext();
    playSE('click');
    setCurrentPage(page);
  };

  const handleLogin = async () => {
    if (!loginId || loginId.length !== 8) return;
    await initContext();
    playSE('click');
    let allUsers: Record<string, any> = {};
    try { const stored = localStorage.getItem('aichi_exam_all_users'); allUsers = stored ? JSON.parse(stored) : {}; } catch (e) {}
    const existing = allUsers[loginId];
    if (existing) {
      setUser({ ...existing, mastery: existing.mastery || {} });
      const savedHistory = localStorage.getItem(`aichi_exam_history_${loginId}`);
      setTestHistory(savedHistory ? JSON.parse(savedHistory) : []);
      setCurrentPage('HOME');
    } else {
      if (!isFirstLogin) setIsFirstLogin(true);
      else if (nickname.trim()) {
        const newUser: ExtendedUserProfile = { 
          id: loginId, 
          nickname: nickname.trim(), 
          city: selectedCity,
          points: 200, 
          totalPoints: 200, 
          loginDays: 1, 
          lastLoginDate: new Date().toISOString().split('T')[0], 
          unlockedRewards: [], 
          equippedRewardId: null, 
          mastery: {} 
        };
        saveUserData(newUser);
        setTestHistory([]);
        setCurrentPage('HOME');
      }
    }
  };

  const handleSpeak = (text: string) => {
    speakMessage(text);
  };

  const currentWordList = useMemo(() => {
    if (filterYear) return WORD_BANK.filter(w => w.exampleSentence.includes(filterYear));
    if (filterTheme) return WORD_BANK.filter(w => w.exampleMeaning.includes(filterTheme));
    const stageStartIndex = (selectedStage - 1) * 30;
    return WORD_BANK.slice(stageStartIndex, stageStartIndex + 30);
  }, [selectedStage, filterYear, filterTheme]);

  const startQuiz = async (mode: StudyMode) => {
    if (!user) return;
    await initContext();
    playSE('click');
    const sortedWords = [...currentWordList].sort((a, b) => (user.mastery[a.id] || 0) - (user.mastery[b.id] || 0) || Math.random() - 0.5);
    const selectedWordsForQuiz = sortedWords.slice(0, 10);
    setQuizQuestions(generateQuizOffline(selectedWordsForQuiz, mode, WORD_BANK));
    setCurrentQuizIdx(0); setCorrectCount(0); setLastAnswerFeedback(null); setStudyMode(mode); setSessionCorrectIds([]);
    setCurrentPage('QUIZ');
  };

  const computedRanking = useMemo(() => {
    let allUsersMap: Record<string, any> = {};
    try { const stored = localStorage.getItem('aichi_exam_all_users'); allUsersMap = stored ? JSON.parse(stored) : {}; } catch (e) {}
    
    const rankings = Object.values(allUsersMap).map((u: any) => {
      let periodPoints = 0;
      if (rankingPeriod === 'TOTAL') {
        periodPoints = u.totalPoints || 0;
      } else {
        const now = Date.now();
        const dayMs = 24 * 60 * 60 * 1000;
        const threshold = rankingPeriod === 'DAY' ? dayMs : rankingPeriod === 'WEEK' ? dayMs * 7 : dayMs * 30;
        try {
          const historyStr = localStorage.getItem(`aichi_exam_history_${u.id}`);
          if (historyStr) {
            const history: TestResult[] = JSON.parse(historyStr);
            periodPoints = history.filter(h => (now - h.timestamp) < threshold).reduce((sum, h) => sum + h.score, 0);
          }
        } catch (e) {}
      }
      return { id: u.id, nickname: u.nickname, city: u.city, displayPoints: periodPoints };
    });
    return rankings.sort((a, b) => b.displayPoints - a.displayPoints).slice(0, 20);
  }, [rankingPeriod, currentPage]);

  const years = ["R7", "R6", "R5", "R4"];
  const themes = ["IT", "環境", "社会", "文化", "サービス", "教育", "安全", "共通"];

  const renderContent = () => {
    if (currentPage === 'LOGIN') {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-[#1a1a1a] page-enter text-center">
          <div className="w-full max-w-sm">
            <div className="mb-4 text-7xl animate-bounce">🔥</div>
            <h1 className="text-4xl font-black text-white mb-1 italic tracking-tighter">AICHI EXAM</h1>
            <p className="text-[10px] font-black text-red-500 tracking-[0.4em] mb-10 uppercase">Spark Your Soul</p>
            <div className="space-y-4">
              <div className="text-left space-y-1">
                <label className="text-[10px] font-black text-zinc-500 ml-2 uppercase">Student ID</label>
                <input type="text" inputMode="numeric" placeholder="受験番号(8桁)" maxLength={8} className="w-full bg-[#2a2a2a] border-2 border-zinc-700 p-5 rounded-2xl text-center text-2xl font-black text-white outline-none focus:border-red-500 transition-all" value={loginId} onChange={e => setLoginId(e.target.value.replace(/\D/g, ''))} />
              </div>
              {isFirstLogin && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="text-left space-y-1">
                    <label className="text-[10px] font-black text-zinc-500 ml-2 uppercase">Nickname (No Real Name!)</label>
                    <input type="text" placeholder="ニックネーム" className="w-full bg-[#2a2a2a] border-2 border-zinc-700 p-5 rounded-2xl text-center font-black text-white outline-none focus:border-red-500" value={nickname} onChange={e => setNickname(e.target.value)} />
                    <p className="text-[9px] text-red-400 mt-1 ml-2">※本名は絶対に入力しないでね！</p>
                  </div>
                  <div className="relative text-left space-y-1">
                    <label className="text-[10px] font-black text-zinc-500 ml-2 uppercase">Area</label>
                    <select className="w-full bg-[#2a2a2a] border-2 border-zinc-700 p-5 rounded-2xl text-center font-black text-white outline-none appearance-none" value={selectedCity} onChange={e => setSelectedCity(e.target.value)}>
                      {AICHI_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <div className="absolute right-5 bottom-5 pointer-events-none text-zinc-500">▼</div>
                  </div>
                </div>
              )}
              <button onClick={handleLogin} disabled={loginId.length < 8} className="w-full bg-red-600 disabled:bg-zinc-800 text-white py-5 rounded-2xl font-black text-xl shadow-xl active:scale-95 transition-all mt-4">
                {isFirstLogin ? '挑戦を開始する' : 'ゲートを開く'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!user) return null;

    switch (currentPage) {
      case 'HOME':
        const equipped = REWARDS.find(r => r.id === user.equippedRewardId);
        return (
          <div className="p-6 pt-12 space-y-10 page-enter pb-32 flex flex-col items-center">
            <div className="w-48 h-48 bg-white border-4 border-zinc-800 rounded-3xl shadow-xl flex items-center justify-center text-8xl relative overflow-hidden">
               <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/notebook.png')]"></div>
               {equipped ? equipped.emoji : '📖'}
            </div>
            <div className="bg-zinc-800 p-8 rounded-[2rem] shadow-2xl max-w-[340px] w-full text-center relative">
               <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 bg-zinc-800 rotate-45"></div>
               <p className="text-white font-black text-xl italic leading-snug">「{currentQuote.text}」</p>
               <p className="text-zinc-500 text-[10px] mt-4 font-black uppercase tracking-widest">— {currentQuote.author}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
               <button onClick={() => navTo('LEARN')} className="bg-white p-7 rounded-3xl shadow-lg border-b-8 border-zinc-200 flex flex-col items-center gap-3 active:translate-y-1 active:border-b-0 transition-all">
                 <span className="text-5xl">📓</span><span className="text-xs font-black text-zinc-800 uppercase">Training</span>
               </button>
               <button onClick={() => navTo('RANKING')} className="bg-white p-7 rounded-3xl shadow-lg border-b-8 border-zinc-200 flex flex-col items-center gap-3 active:translate-y-1 active:border-b-0 transition-all">
                 <span className="text-5xl">📈</span><span className="text-xs font-black text-zinc-800 uppercase">Ranking</span>
               </button>
            </div>
          </div>
        );
      case 'LEARN':
        return (
          <div className="p-6 pt-12 space-y-8 page-enter pb-32">
            <div className="flex bg-zinc-200 p-2 rounded-2xl">
              {(['STAGE', 'YEAR', 'THEME'] as const).map(tab => (
                <button key={tab} onClick={() => setLearnTab(tab)} className={`flex-1 py-4 rounded-xl font-black text-[12px] uppercase tracking-widest transition-all ${learnTab === tab ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500'}`}>{tab === 'STAGE' ? '番号順' : tab === 'YEAR' ? '年度別' : 'トピック'}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {learnTab === 'STAGE' && Array.from({ length: 5 }).map((_, i) => (
                <button key={i} onClick={() => { setSelectedStage(i + 1); setFilterYear(null); setFilterTheme(null); navTo('TEST'); }} className="p-8 bg-white rounded-3xl border-2 border-zinc-100 shadow-md active:scale-95 flex flex-col items-center gap-3">
                  <span className="text-3xl">🎯</span><span className="font-black text-xl text-zinc-800">Stage {i+1}</span>
                </button>
              ))}
              {learnTab === 'YEAR' && years.map(yr => (
                <button key={yr} onClick={() => { setFilterYear(yr); setFilterTheme(null); navTo('TEST'); }} className="p-8 bg-zinc-800 text-white rounded-3xl shadow-xl active:scale-95 flex flex-col items-center gap-2">
                  <span className="text-[10px] font-black opacity-40">TARGET</span><span className="text-4xl font-black italic">{yr}</span>
                </button>
              ))}
              {learnTab === 'THEME' && themes.map(th => (
                <button key={th} onClick={() => { setFilterTheme(th); setFilterYear(null); navTo('TEST'); }} className="p-6 bg-white rounded-3xl border-2 border-zinc-100 shadow-md active:scale-95 font-black text-xl text-zinc-800">{th}</button>
              ))}
            </div>
          </div>
        );
      case 'TEST':
        return (
          <div className="p-4 pt-10 space-y-4 page-enter pb-48 flex flex-col items-center">
            <div className="flex items-center justify-between w-full max-w-sm mb-1 px-1">
              <button onClick={() => navTo('LEARN')} className="text-zinc-800 font-black text-[9px] bg-white px-3 py-2 rounded-xl border-2 border-zinc-800 uppercase shadow-[2px_2px_0px_#27272a]">Back</button>
              <h2 className="text-lg font-black text-zinc-800 italic underline decoration-red-500 decoration-2 truncate max-w-[200px]">{filterYear || filterTheme || `Stage ${selectedStage}`}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 w-full max-w-sm mb-2 px-1">
              <button onClick={() => startQuiz('EN_TO_JP')} className="bg-zinc-800 text-white py-3 rounded-2xl font-black text-xs shadow-xl active:translate-y-1">英和テスト</button>
              <button onClick={() => startQuiz('JP_TO_EN')} className="bg-white text-zinc-800 border-2 border-zinc-800 py-3 rounded-2xl font-black text-xs shadow-xl active:translate-y-1">和英テスト</button>
            </div>
            <div className="space-y-2 w-full max-w-sm overflow-y-auto max-h-[64vh] custom-scrollbar px-1">
              {currentWordList.map((w, idx) => (
                <div key={w.id} className="p-3.5 bg-white rounded-xl border-2 border-zinc-50 flex items-center justify-between shadow-sm">
                  <div className="min-w-0 flex-1 pr-3">
                    <div className="flex items-center gap-1.5 mb-0.5"><span className="text-[8px] font-black text-zinc-300 uppercase">NO.{idx+1}</span><MasteryStars level={user.mastery[w.id]||0} /></div>
                    <p className="text-base font-black text-zinc-800 leading-tight truncate">{w.word}</p>
                    <p className="text-[11px] font-bold text-zinc-500 mb-1.5 truncate">{w.meaning}</p>
                    <div className="flex gap-1 flex-wrap">
                      <span className="text-[7px] bg-red-600 text-white px-1.5 py-0.5 rounded-sm font-black whitespace-nowrap">{w.exampleSentence.replace('Exam Info: ', '')}</span>
                      <span className="text-[7px] bg-zinc-100 text-zinc-400 px-1.5 py-0.5 rounded-sm font-black whitespace-nowrap">{w.exampleMeaning.replace('テーマ: ', '')}</span>
                    </div>
                  </div>
                  <button onClick={() => handleSpeak(w.word)} className="text-2xl flex-shrink-0 p-1 bg-zinc-50 rounded-lg active:scale-90">🔊</button>
                </div>
              ))}
            </div>
          </div>
        );
      case 'QUIZ':
        const q = quizQuestions[currentQuizIdx];
        return (
          <div className="p-4 pt-12 min-h-screen page-enter bg-[#1a1a1a] flex flex-col items-center text-center">
            {lastAnswerFeedback && <div className="fixed inset-0 flex items-center justify-center z-[100] animate-result-pop"><span className={`text-[12rem] font-black drop-shadow-2xl ${lastAnswerFeedback === 'CORRECT' ? 'text-red-500' : 'text-zinc-600'}`}>{lastAnswerFeedback === 'CORRECT' ? '○' : '×'}</span></div>}
            <div className="w-full max-w-sm space-y-6">
              <div className="bg-white p-8 rounded-[2.5rem] border-8 border-zinc-800 shadow-2xl relative min-h-[160px] flex items-center justify-center">
                <div className="absolute -top-5 bg-red-600 text-white px-5 py-1.5 rounded-full font-black text-xs tracking-widest shadow-lg">{currentQuizIdx+1} / 10</div>
                <h3 className="text-lg font-black text-zinc-800 leading-tight tracking-tighter break-words px-2">{q?.question}</h3>
              </div>
              <div className="grid gap-3">
                {q?.options.map((opt, i) => (
                  <button key={i} onClick={() => {
                    if (lastAnswerFeedback) return;
                    const isCorrect = opt === q.correctAnswer;
                    playSE(isCorrect ? 'correct' : 'wrong');
                    setLastAnswerFeedback(isCorrect ? 'CORRECT' : 'WRONG');
                    if (isCorrect) {
                      setCorrectCount(c => c + 1);
                      const targetWord = WORD_BANK.find(w => studyMode === 'EN_TO_JP' ? w.meaning === q.correctAnswer : w.word === q.correctAnswer);
                      if (targetWord) setSessionCorrectIds(prev => [...prev, targetWord.id]);
                    }
                    setTimeout(() => {
                      if (currentQuizIdx + 1 < 10) { setCurrentQuizIdx(idx => idx + 1); setLastAnswerFeedback(null); }
                      else {
                        const finalScore = isCorrect ? correctCount + 1 : correctCount;
                        const newMastery = { ...user.mastery };
                        sessionCorrectIds.concat(isCorrect ? [WORD_BANK.find(w => studyMode === 'EN_TO_JP' ? w.meaning === q.correctAnswer : w.word === q.correctAnswer)?.id || ''] : []).forEach(id => {
                          if (id) newMastery[id] = Math.min((newMastery[id] || 0) + 1, 3);
                        });
                        const updatedUser = { ...user, points: user.points + finalScore, totalPoints: user.totalPoints + finalScore, mastery: newMastery };
                        const updatedHistory = [{ score: finalScore, total: 10, date: new Date().toLocaleDateString(), timestamp: Date.now(), category: filterYear || filterTheme || `Stage ${selectedStage}` }, ...testHistory].slice(0, 20);
                        setTestHistory(updatedHistory);
                        saveUserData(updatedUser);
                        localStorage.setItem(`aichi_exam_history_${updatedUser.id}`, JSON.stringify(updatedHistory));
                        setCurrentPage('REVIEW');
                      }
                    }, isCorrect ? 500 : 1500);
                  }} disabled={!!lastAnswerFeedback} className={`bg-[#2a2a2a] p-5 rounded-2xl border-4 text-center font-black text-lg shadow-xl transition-all ${lastAnswerFeedback ? (opt === q.correctAnswer ? 'bg-red-600 border-red-600 text-white scale-[1.02]' : 'opacity-20 grayscale border-zinc-700') : 'border-zinc-700 text-white active:bg-zinc-700'}`}>{opt}</button>
                ))}
              </div>
            </div>
          </div>
        );
      case 'RANKING':
        return (
          <div className="p-6 pt-12 space-y-8 page-enter pb-32 flex flex-col items-center text-center">
            <h2 className="text-4xl font-black text-zinc-800 italic mb-2 tracking-tighter leading-none">AICHI TOP 20</h2>
            <div className="grid grid-cols-4 gap-1 bg-zinc-200 p-1 rounded-2xl w-full max-w-sm mb-4">
              {(['DAY', 'WEEK', 'MONTH', 'TOTAL'] as const).map(p => (
                <button key={p} onClick={() => { setRankingPeriod(p); playSE('click'); }} className={`py-3 rounded-xl font-black text-[10px] tracking-widest transition-all ${rankingPeriod === p ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500'}`}>{p === 'DAY' ? '今日' : p === 'WEEK' ? '週' : p === 'MONTH' ? '月' : '累計'}</button>
              ))}
            </div>
            <div className="space-y-3 w-full max-w-sm">
              {computedRanking.length === 0 ? <p className="text-zinc-300 font-black italic py-10">データ収集中...</p> : 
                computedRanking.map((u, i) => (
                <div key={u.id} className={`p-5 bg-white rounded-3xl flex items-center gap-4 border-4 relative overflow-hidden ${u.id === user.id ? 'border-red-500 shadow-xl scale-[1.02]' : 'border-zinc-100 opacity-95'}`}>
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl flex-shrink-0 ${i === 0 ? 'bg-yellow-400 text-white ring-4 ring-yellow-50' : i === 1 ? 'bg-zinc-300 text-white' : i === 2 ? 'bg-orange-400 text-white' : 'bg-zinc-100 text-zinc-400'}`}>{i + 1}</div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest">{u.city}</p>
                    <p className="text-lg font-black truncate text-zinc-800">{u.nickname}</p>
                  </div>
                  <p className="text-2xl font-black text-red-600">{u.displayPoints}<span className="text-[10px] ml-1 opacity-40">PT</span></p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'SHOP':
        return (
          <div className="p-6 pt-12 space-y-8 page-enter pb-48 flex flex-col items-center">
            <div className="flex justify-between items-end w-full max-w-sm px-2">
              <h2 className="text-4xl font-black text-zinc-800 italic">Supplies</h2>
              <div className="bg-red-600 text-white px-6 py-3 rounded-full font-black text-lg shadow-xl">{user.points} PT</div>
            </div>
            <div className="grid gap-4 w-full max-w-sm">
              {REWARDS.map(r => (
                <div key={r.id} className="bg-white p-5 rounded-[2rem] border-2 border-zinc-100 flex items-center justify-between shadow-md">
                  <div className="flex items-center gap-4 flex-1">
                    <div className="text-5xl flex-shrink-0">{r.emoji}</div>
                    <div className="text-left min-w-0">
                      <p className="text-lg font-black text-zinc-800 leading-none mb-1.5 truncate">{r.name}</p>
                      <p className="text-[10px] font-bold text-zinc-400 italic leading-snug line-clamp-2 pr-2">「{r.description}」</p>
                    </div>
                  </div>
                  <div className="ml-2 flex-shrink-0">
                    {user.unlockedRewards.includes(r.id) ? (user.equippedRewardId === r.id ? <span className="text-zinc-300 font-black text-[10px] uppercase">Equipped</span> : <button onClick={() => saveUserData({...user, equippedRewardId: r.id})} className="bg-zinc-100 px-4 py-2.5 rounded-xl font-black text-[10px]">装備</button>) : <button onClick={() => { if (user.points >= r.cost) saveUserData({...user, points: user.points - r.cost, unlockedRewards: [...user.unlockedRewards, r.id], equippedRewardId: r.id}); }} className="bg-zinc-800 text-white px-4 py-2.5 rounded-xl font-black text-[10px]">{r.cost}P</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      case 'REVIEW':
        const last = testHistory[0];
        return (
          <div className="p-6 pt-12 space-y-12 page-enter pb-32 flex flex-col items-center text-center">
            <div className="text-9xl animate-pulse">{last?.score === 10 ? '🈠' : '📔'}</div>
            <div className="bg-zinc-800 p-10 rounded-[3rem] shadow-2xl w-full max-w-[340px]">
               <p className="text-6xl font-black text-white mb-2">{last?.score}<span className="text-2xl text-zinc-600">/10</span></p>
               <p className="font-black text-red-500 text-xl italic leading-tight mt-6 underline decoration-white decoration-2 underline-offset-4">「{last?.score === 10 ? '完璧だ。油断せず次のステージへ！' : '1点の重みを噛み締めろ。もう一度だ。'}」</p>
            </div>
            <div className="space-y-4 w-full max-w-sm">
              <h3 className="text-xl font-black text-zinc-800 italic uppercase tracking-widest">Recent Performance</h3>
              {testHistory.length === 0 ? <p className="text-zinc-300 italic">履歴がありません</p> : 
                testHistory.map((h, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl flex justify-between items-center border-l-[12px] border-zinc-800 shadow-md">
                  <div className="text-left min-w-0 flex-1 pr-2">
                    <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest truncate block">{h.category}</span>
                    <p className="text-lg font-black text-zinc-800">{h.date}</p>
                  </div>
                  <p className="text-4xl font-black text-zinc-800 flex-shrink-0">{h.score}<span className="text-sm text-zinc-300">/10</span></p>
                </div>
              ))}
            </div>
          </div>
        );
      default: return null;
    }
  };

  return (
    <div className="min-h-screen relative bg-[#fdfbf7] overflow-x-hidden">
      {currentPage !== 'LOGIN' && user && (
        <header className="px-5 py-5 flex justify-between items-center sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b-2 border-zinc-100 shadow-md">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navTo('HOME')}>
            <div className="w-10 h-10 bg-zinc-800 rounded-xl flex items-center justify-center text-xl shadow-lg">🎯</div>
            <div className="flex flex-col items-start leading-none min-w-0"><h1 className="text-[9px] font-black text-zinc-400 uppercase tracking-[0.2em]">Examinee Status</h1><span className="text-[12px] font-black text-zinc-800 truncate max-w-[120px]">{user.nickname} <span className="text-[8px] text-zinc-400">@{user.city}</span></span></div>
          </div>
          <div className="bg-red-50 px-4 py-2 rounded-full border-2 border-red-100 font-black text-[10px] text-red-600 shadow-inner">
             {user.points} PT
          </div>
        </header>
      )}
      <main className="max-w-md mx-auto w-full">{renderContent()}</main>
      {currentPage !== 'LOGIN' && user && <Navigation current={currentPage} setPage={navTo} />}
      <style>{`
        .page-enter { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes resultPop { 0% { transform: scale(0.5); opacity: 0; } 20% { transform: scale(1.1); opacity: 1; } 80% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.3); opacity: 0; } }
        .animate-result-pop { animation: resultPop 1.3s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #d4d4d8; border-radius: 10px; }
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      `}</style>
    </div>
  );
};

export default App;
