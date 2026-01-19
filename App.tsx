
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UserProfile, AppState, WordCard, QuizQuestion, StudyMode, TestResult, Reward } from './types';
import { initAudio, speakMessage, generateQuizOffline } from './services/geminiService';
import { WORD_BANK } from './constants/wordBank';
import Navigation from './components/Navigation.tsx';

interface ExtendedUserProfile extends UserProfile {
  equippedRewardId: string | null;
  mastery: Record<string, number>; 
  examDate?: string; // "YYYY-MM-DD"形式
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
  { id: 'i11', name: '合格祈願ミサンガ', cost: 1800, emoji: '🧶', description: '切れた時に、君の努力が実を結ぶと言われている。', secret: true },
  { id: 'i12', name: '伝説の赤ペン', cost: 2200, emoji: '🖍️', description: '間違いが光って見えるという伝説のペン。', secret: true },
  { id: 'i13', name: '入試突破の鍵', cost: 5000, emoji: '🔑', description: '志望校の門をこじ開ける、最終決戦用アイテム。', secret: true },
];

const ENCOURAGEMENT_QUOTES = [
  { text: "迷う時間で、1語いけ。", author: "英語の神" },
  { text: "単語は逃げない。やるかどうかだ。", author: "英語の神" },
  { text: "今日やった分は、確実に残る。", author: "英語 of GOD" },
  { text: "覚えた数＝武器の数。", author: "英語 of GOD" },
  { text: "単語帳、開け。それだけ。", author: "英語 of GOD" },
  { text: "正直、直前が一番伸びた。", author: "合格した先輩" },
  { text: "不安は消えない。慣れるだけ。", author: "合格した先輩" },
  { text: "本番、思ったより普通。", author: "合格した先輩" },
  { text: "やり切った感覚は残る。", author: "合格した先輩" },
  { text: "直前の行動が、そのまま出る。", author: "合格した先輩" },
  { text: "1点の重みを知る者が勝つ。", author: "英語の神" },
  { text: "昨日より今日、1ミリの成長。", author: "英語の神" },
  { text: "ペンを動かした分だけ、道は開く。", author: "英語の神" },
  { text: "限界は自分が決めているだけ。", author: "英語の神" },
  { text: "「できない」を「できた」に変える快感。", author: "英語の神" },
  { text: "試験会場には努力も一緒に連れていけ。", author: "合格した先輩" },
  { text: "リスニングは耳じゃなく心で聴け。", author: "合格した先輩" },
  { text: "長文は物語だ。楽しんだもん勝ち。", author: "合格した先輩" },
  { text: "前日の夜は、自分を信じて寝るだけ。", author: "合格した先輩" },
  { text: "一問一問、丁寧に仕留める。", author: "合格した先輩" },
  { text: "休息も、戦略の一部だ。", author: "英語の神" },
  { text: "朝の10分は、夜の1時間に匹敵する。", author: "英語の神" },
  { text: "ミスは宝の山。次は間違えない。", author: "英語の神" },
  { text: "苦しいのは、登っている証拠。", author: "英語の神" },
  { text: "未来の自分が、今の君に感謝する。", author: "英語の神" },
  { text: "文法はパズル。型を覚えれば勝ち。", author: "合格した先輩" },
  { text: "英作文は、知っている表現の組み合わせ。", author: "合格した先輩" },
  { text: "分からない単語は推測する力も大事。", author: "合格した先輩" },
  { text: "見直しは、自分への最後のご褒美。", author: "合格した先輩" },
  { text: "ケアレスミスは実力のうち。甘く見るな。", author: "合格した先輩" },
  { text: "夢を語るな、結果で示せ。", author: "英語の神" },
  { text: "努力の基準値を上げろ。", author: "英語の神" },
  { text: "逃げ道を作るな。正面からぶつかれ。", author: "英語の神" },
  { text: "言い訳を探す暇があるなら、単語帳を見ろ。", author: "英語の神" },
  { text: "勝利の女神は、細部に宿る。", author: "英語の神" },
  { text: "偏差値より、昨日の自分を超えたか。", author: "合格した先輩" },
  { text: "塾の帰り道、覚えた単語を復唱した。", author: "合格した先輩" },
  { text: "トイレの壁は、最強の暗記場所。", author: "合格した先輩" },
  { text: "友達と問題を出し合うのが、一番効いた。", author: "合格した先輩" },
  { text: "模試の結果で泣くより、本番で笑え。", author: "合格した先輩" },
  { text: "才能じゃない、圧倒的な量だ。", author: "英語の神" },
  { text: "質を求めるなら、まず量をこなせ。", author: "英語の神" },
  { text: "1語の差が、合否の境界線。", author: "英語の神" },
  { text: "自信は、練習量からしか生まれない。", author: "英語の神" },
  { text: "止まらなければ、必ず辿り着く。", author: "英語の神" },
  { text: "最後は「絶対に受かる」という気合。", author: "合格した先輩" },
  { text: "名前の書き忘れ、それだけは絶対ダメ。", author: "合格した先輩" },
  { text: "会場の椅子は、意外と冷たいから注意。", author: "合格した先輩" },
  { text: "落ち着け。きみなら、できる。", author: "合格した先輩" },
  { text: "終わったら、美味しいもの食べようぜ。", author: "合格した先輩" },
];

const useSoundSystem = () => {
  const audioCtx = useRef<AudioContext | null>(null);
  const bgmNode = useRef<AudioBufferSourceNode | null>(null);
  const [isBgmPlaying, setIsBgmPlaying] = useState(false);
  const customBgmPath = '/assets/bgm.mp3';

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

  const stopBgmInternal = () => {
    if (bgmNode.current) {
      try {
        bgmNode.current.stop(0); // 即座に停止
        bgmNode.current.disconnect();
      } catch (e) {
        // すでに止まっている場合のエラーを無視
      }
      bgmNode.current = null;
    }
    setIsBgmPlaying(false);
  };

  const toggleBgm = async () => {
    const ctx = await initContext();
    
    // 現在再生中なら、問答無用で止める
    if (isBgmPlaying || bgmNode.current) {
      stopBgmInternal();
      return;
    }

    // 再生開始
    try {
      const response = await fetch(customBgmPath);
      if (!response.ok) throw new Error('BGM not found');
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      
      // 再生直前に念のため既存ノードを掃除（安全策）
      if (bgmNode.current) stopBgmInternal();

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.3;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      bgmNode.current = source;
      setIsBgmPlaying(true);
    } catch (e) {
      // BGMファイルがない場合のフォールバック
      if (bgmNode.current) stopBgmInternal();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      bgmNode.current = (osc as any);
      setIsBgmPlaying(true);
    }
  };

  return { playSE, initContext, isBgmPlaying, toggleBgm, stopBgm: stopBgmInternal };
};

const MasteryStars: React.FC<{ level: number }> = ({ level }) => {
  const getStarColor = (i: number) => {
    if (i > level) return 'text-zinc-100';
    if (level >= 5) return 'text-indigo-400 animate-pulse'; 
    if (level === 4) return 'text-cyan-400';                
    if (level === 3) return 'text-yellow-400';               
    if (level === 2) return 'text-zinc-400';                 
    return 'text-orange-400';                                
  };
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={`text-[9px] ${getStarColor(i)} transition-colors duration-500`}>★</span>
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<AppState>('LOGIN');
  const [user, setUser] = useState<ExtendedUserProfile | null>(null);
  const [loginId, setLoginId] = useState('');
  const [nickname, setNickname] = useState('');
  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIdx, setCurrentQuizIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [lastAnswerFeedback, setLastAnswerFeedback] = useState<'CORRECT' | 'WRONG' | null>(null);
  const [testHistory, setTestHistory] = useState<TestResult[]>([]);
  const [studyMode, setStudyMode] = useState<StudyMode>('EN_TO_JP');
  const [sessionCorrectIds, setSessionCorrectIds] = useState<string[]>([]);
  const [learnTab, setLearnTab] = useState<'STAGE' | 'YEAR' | 'THEME'>('STAGE');
  const [filterYear, setFilterYear] = useState<string | null>(null);
  const [filterTheme, setFilterTheme] = useState<string | null>(null);
  
  const [currentQuote, setCurrentQuote] = useState(ENCOURAGEMENT_QUOTES[0]);

  const { playSE, initContext, isBgmPlaying, toggleBgm, stopBgm } = useSoundSystem();

  useEffect(() => {
    if (currentPage === 'HOME') {
      const randomIndex = Math.floor(Math.random() * ENCOURAGEMENT_QUOTES.length);
      setCurrentQuote(ENCOURAGEMENT_QUOTES[randomIndex]);
    }
  }, [currentPage]);

  const weakWords = useMemo(() => {
    if (!user) return [];
    return WORD_BANK.filter(w => (user.mastery[w.id] || 0) < 3);
  }, [user?.mastery]);

  const masterCount = useMemo(() => {
    if (!user) return 0;
    return Object.values(user.mastery).filter((v: number) => v >= 5).length;
  }, [user?.mastery]);

  const daysToExam = useMemo(() => {
    if (!user?.examDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exam = new Date(user.examDate);
    exam.setHours(0, 0, 0, 0);
    const diff = exam.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [user?.examDate]);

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
    initAudio();
    speakMessage(text);
  };

  const currentWordList = useMemo(() => {
    if (filterYear) return WORD_BANK.filter(w => w.exampleSentence.includes(filterYear));
    if (filterTheme) return WORD_BANK.filter(w => w.exampleMeaning.includes(filterTheme));
    const stageStartIndex = (selectedStage - 1) * 30;
    return WORD_BANK.slice(stageStartIndex, stageStartIndex + 30);
  }, [selectedStage, filterYear, filterTheme]);

  const getStageMastery = (stageIdx: number) => {
    if (!user) return 0;
    const startIndex = stageIdx * 30;
    const stageWords = WORD_BANK.slice(startIndex, startIndex + 30);
    const sum = stageWords.reduce((acc, w) => acc + (user.mastery[w.id] || 0), 0);
    return Math.floor((sum / (stageWords.length * 5)) * 100);
  };

  const startQuiz = async (mode: StudyMode, customList?: WordCard[]) => {
    if (!user) return;
    await initContext();
    playSE('click');
    
    const baseList = customList || currentWordList;
    const sortedWords = [...baseList].sort((a, b) => {
      const masteryA = user.mastery[a.id] || 0;
      const masteryB = user.mastery[b.id] || 0;
      if (masteryA !== masteryB) return masteryA - masteryB;
      return Math.random() - 0.5;
    });

    const selectedWordsForQuiz = sortedWords.slice(0, 10);
    setQuizQuestions(generateQuizOffline(selectedWordsForQuiz, mode, WORD_BANK));
    setCurrentQuizIdx(0); setCorrectCount(0); setLastAnswerFeedback(null); setStudyMode(mode); setSessionCorrectIds([]);
    setCurrentPage('QUIZ');
  };

  const years = ["R7", "R6", "R5", "R4"];
  const themes = ["IT", "環境", "社会", "文化", "サービス", "教育", "安全", "共通"];

  const renderContent = () => {
    if (currentPage === 'LOGIN') {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-[#1a1a1a] page-enter text-center">
          <div className="w-full max-w-sm">
            <div className="mb-4 text-7xl animate-bounce">🔥</div>
            <h1 className="text-4xl font-black text-white mb-1 italic tracking-tighter">AICHI EXAM</h1>
            <p className="text-[10px] font-black text-red-500 tracking-[0.4em] mb-12 uppercase">Spark Your Soul</p>
            <div className="space-y-4">
              <div className="text-left space-y-1">
                <label className="text-[10px] font-black text-zinc-500 ml-2 uppercase">Student ID (8 digits)</label>
                <input type="text" inputMode="numeric" placeholder="受験番号(8桁)" maxLength={8} className="w-full bg-[#2a2a2a] border-2 border-zinc-700 p-5 rounded-2xl text-center text-2xl font-black text-white outline-none focus:border-red-500 transition-all" value={loginId} onChange={e => setLoginId(e.target.value.replace(/\D/g, ''))} />
              </div>
              {isFirstLogin && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="text-left space-y-1">
                    <label className="text-[10px] font-black text-zinc-500 ml-2 uppercase">Nickname (No Real Name!)</label>
                    <input type="text" placeholder="ニックネーム" className="w-full bg-[#2a2a2a] border-2 border-zinc-700 p-5 rounded-2xl text-center font-black text-white outline-none focus:border-red-500" value={nickname} onChange={e => setNickname(e.target.value)} />
                    <p className="text-[9px] text-red-400 mt-1 ml-2">※本名は絶対に入力しないでね！</p>
                  </div>
                </div>
              )}
              <button onClick={handleLogin} disabled={loginId.length < 8} className="w-full bg-red-600 disabled:bg-zinc-800 text-white py-5 rounded-2xl font-black text-xl shadow-xl active:scale-95 transition-all mt-4">ゲートを突破する</button>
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
          <div className="p-4 pt-4 space-y-4 page-enter pb-28 flex flex-col items-center">
            <div className="w-full max-w-sm px-2">
              {daysToExam !== null ? (
                <div className="bg-red-600 text-white px-6 py-6 rounded-[2.5rem] shadow-[0_20px_50px_rgba(220,38,38,0.3)] flex flex-col items-center border-b-8 border-red-800 relative overflow-hidden group">
                  <div className="absolute top-0 left-0 w-full h-1 bg-white/20"></div>
                  <span className="text-[11px] font-black uppercase tracking-[0.3em] opacity-80 mb-1">FINAL EXAM COUNTDOWN</span>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-black text-red-100 italic">あと</span>
                    <span className="text-7xl font-black italic tracking-tighter drop-shadow-lg scale-110">
                      {daysToExam === 0 ? "当日" : daysToExam < 0 ? "終了" : daysToExam}
                    </span>
                    <span className="text-2xl font-black text-red-100 italic">日</span>
                  </div>
                </div>
              ) : (
                <button onClick={() => navTo('REVIEW')} className="w-full bg-white text-zinc-400 py-4 rounded-3xl text-[10px] font-black border-4 border-dashed border-zinc-200 uppercase tracking-widest hover:border-red-300 transition-colors">
                  分析画面から入試日を設定してください 🔥
                </button>
              )}
            </div>

            <div className="w-44 h-44 bg-white border-4 border-zinc-800 rounded-[3rem] shadow-2xl flex items-center justify-center text-7xl relative overflow-hidden mt-2">
               <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/notebook.png')]"></div>
               <div className="animate-bounce-slow">
                 {equipped ? equipped.emoji : '📖'}
               </div>
            </div>

            <div className="bg-zinc-800 p-6 rounded-[2.5rem] shadow-2xl max-w-[340px] w-full text-center relative mx-4">
               <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-zinc-800 rotate-45"></div>
               <p className="text-white font-black text-[17px] italic leading-relaxed">「{currentQuote.text}」</p>
               <p className="text-zinc-500 text-[9px] mt-3 font-black uppercase tracking-widest">— {currentQuote.author}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full max-w-sm px-4">
               <button onClick={() => navTo('LEARN')} className="bg-white p-5 rounded-[2rem] shadow-xl border-b-8 border-zinc-200 flex flex-col items-center gap-2 active:translate-y-1 active:border-b-0 transition-all hover:bg-zinc-50">
                 <span className="text-4xl">📓</span><span className="text-[11px] font-black text-zinc-800 uppercase tracking-widest">Training</span>
               </button>
               <button onClick={() => navTo('SHOP')} className="bg-white p-5 rounded-[2rem] shadow-xl border-b-8 border-zinc-200 flex flex-col items-center gap-2 active:translate-y-1 active:border-b-0 transition-all hover:bg-zinc-50">
                 <span className="text-4xl">🎒</span><span className="text-[11px] font-black text-zinc-800 uppercase tracking-widest">Shop</span>
               </button>
            </div>
          </div>
        );
      case 'LEARN':
        return (
          <div className="p-4 pt-6 space-y-6 page-enter pb-32">
            <div className="flex bg-zinc-200 p-1 rounded-2xl max-w-sm mx-auto">
              {(['STAGE', 'YEAR', 'THEME'] as const).map(tab => (
                <button key={tab} onClick={() => setLearnTab(tab)} className={`flex-1 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all ${learnTab === tab ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500'}`}>{tab === 'STAGE' ? '番号順' : tab === 'YEAR' ? '年度別' : 'トピック'}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 px-1 max-w-sm mx-auto overflow-y-auto max-h-[70vh] custom-scrollbar">
              {learnTab === 'STAGE' && Array.from({ length: 5 }).map((_, i) => {
                const mastery = getStageMastery(i);
                return (
                  <button key={i} onClick={() => { setSelectedStage(i + 1); setFilterYear(null); setFilterTheme(null); navTo('TEST'); }} className="p-4 bg-white rounded-2xl border-2 border-zinc-100 shadow-sm active:scale-95 flex flex-col items-center gap-1.5 relative overflow-hidden">
                    <span className="text-xl">🎯</span>
                    <span className="font-black text-sm text-zinc-800">Stage {i+1}</span>
                    <div className="w-full bg-zinc-100 h-1 rounded-full mt-1 overflow-hidden">
                      <div className="bg-cyan-500 h-full transition-all duration-1000" style={{ width: `${mastery}%` }}></div>
                    </div>
                    <span className="text-[7px] font-black text-zinc-400 uppercase">Mastery: {mastery}%</span>
                  </button>
                );
              })}
              {learnTab === 'YEAR' && years.map(yr => (
                <button key={yr} onClick={() => { setFilterYear(yr); setFilterTheme(null); navTo('TEST'); }} className="p-5 bg-zinc-800 text-white rounded-2xl shadow-xl active:scale-95 flex flex-col items-center gap-1">
                  <span className="text-[7px] font-black opacity-40 uppercase tracking-widest">Target</span><span className="text-2xl font-black italic">{yr}</span>
                </button>
              ))}
              {learnTab === 'THEME' && themes.map(th => (
                <button key={th} onClick={() => { setFilterTheme(th); setFilterYear(null); navTo('TEST'); }} className="p-4 bg-white rounded-2xl border-2 border-zinc-100 shadow-sm active:scale-95 font-black text-sm text-zinc-800">{th}</button>
              ))}
            </div>
          </div>
        );
      case 'TEST':
        return (
          <div className="p-4 pt-4 space-y-3 page-enter pb-48 flex flex-col items-center">
            <div className="flex items-center justify-between w-full max-w-sm mb-0 px-1">
              <button onClick={() => navTo('LEARN')} className="text-zinc-800 font-black text-[9px] bg-white px-3 py-1.5 rounded-lg border-2 border-zinc-800 uppercase shadow-[2px_2px_0px_#27272a]">Back</button>
              <div className="text-right">
                <h2 className="text-[11px] font-black text-zinc-800 italic truncate max-w-[120px]">{filterYear || filterTheme || `Stage ${selectedStage}`}</h2>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full max-w-sm mb-1 px-1">
              <button onClick={() => startQuiz('EN_TO_JP')} className="bg-zinc-800 text-white py-2.5 rounded-xl font-black text-[10px] shadow-lg active:translate-y-0.5">英和テスト</button>
              <button onClick={() => startQuiz('JP_TO_EN')} className="bg-white text-zinc-800 border-2 border-zinc-800 py-2 rounded-xl font-black text-[10px] shadow-lg active:translate-y-0.5">和英テスト</button>
            </div>
            <div className="space-y-2 w-full max-w-sm overflow-y-auto max-h-[68vh] custom-scrollbar px-1">
              {currentWordList.map((w, idx) => (
                <div key={w.id} className="p-3 bg-white rounded-xl border-2 border-zinc-50 flex items-center justify-between shadow-sm min-h-[70px]">
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[7px] font-black text-zinc-300 uppercase tracking-tighter">NO.{idx+1}</span>
                      <MasteryStars level={user.mastery[w.id]||0} />
                      <span className="text-[7px] font-black text-red-500/60 bg-red-50 px-1 rounded ml-auto">
                        {w.exampleSentence.replace('Exam Info: ', '')}
                      </span>
                    </div>
                    <p className="text-[14px] font-black text-zinc-800 leading-tight truncate">{w.word}</p>
                    <p className="text-[10px] font-bold text-zinc-500 truncate leading-none mt-0.5">{w.meaning}</p>
                  </div>
                  <button 
                    onClick={() => handleSpeak(w.word)} 
                    className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-zinc-50 rounded-xl active:scale-90 shadow-inner text-xl border border-zinc-100"
                  >
                    🔊
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      case 'QUIZ':
        const q = quizQuestions[currentQuizIdx];
        return (
          <div className="p-4 pt-10 min-h-screen page-enter bg-[#1a1a1a] flex flex-col items-center text-center">
            {lastAnswerFeedback && <div className="fixed inset-0 flex items-center justify-center z-[100] animate-result-pop"><span className={`text-[8rem] font-black drop-shadow-2xl ${lastAnswerFeedback === 'CORRECT' ? 'text-red-500' : 'text-zinc-600'}`}>{lastAnswerFeedback === 'CORRECT' ? '○' : '×'}</span></div>}
            <div className="w-full max-w-sm space-y-4">
              <div className="bg-white p-5 rounded-2xl border-4 border-zinc-800 shadow-2xl relative min-h-[120px] flex items-center justify-center">
                <div className="absolute -top-3 bg-red-600 text-white px-3 py-0.5 rounded-full font-black text-[9px] tracking-widest shadow-lg">{currentQuizIdx+1} / 10</div>
                <h3 className="text-sm font-black text-zinc-800 leading-tight tracking-tight break-words px-1">{q?.question}</h3>
              </div>
              <div className="grid gap-2">
                {q?.options.map((opt, i) => (
                  <button key={i} onClick={() => {
                    if (lastAnswerFeedback) return;
                    const isCorrect = opt === q.correctAnswer;
                    playSE(isCorrect ? 'correct' : 'wrong');
                    setLastAnswerFeedback(isCorrect ? 'CORRECT' : 'WRONG');
                    if (isCorrect) {
                      setCorrectCount(c => c + 1);
                      const actualTarget = WORD_BANK.find(w => (studyMode === 'EN_TO_JP' ? w.meaning === q.correctAnswer : w.word === q.correctAnswer));
                      if (actualTarget) setSessionCorrectIds(prev => [...prev, actualTarget.id]);
                    }
                    setTimeout(() => {
                      if (currentQuizIdx + 1 < 10 && currentQuizIdx + 1 < quizQuestions.length) { 
                        setCurrentQuizIdx(idx => idx + 1); setLastAnswerFeedback(null); 
                      } else {
                        const finalScore = isCorrect ? correctCount + 1 : correctCount;
                        const newMastery = { ...user.mastery };
                        const currentWordAtFinish = WORD_BANK.find(w => (studyMode === 'EN_TO_JP' ? w.meaning === q.correctAnswer : w.word === q.correctAnswer));
                        const finalCorrectIds = isCorrect && currentWordAtFinish ? [...sessionCorrectIds, currentWordAtFinish.id] : sessionCorrectIds;
                        finalCorrectIds.forEach(id => { if (id) newMastery[id] = Math.min((newMastery[id] || 0) + 1, 5); });
                        const updatedUser = { ...user, points: user.points + finalScore, totalPoints: user.totalPoints + finalScore, mastery: newMastery };
                        const updatedHistory = [{ score: finalScore, total: Math.min(10, quizQuestions.length), date: new Date().toLocaleDateString(), timestamp: Date.now(), category: filterYear || filterTheme || `Stage ${selectedStage}` }, ...testHistory].slice(0, 20);
                        setTestHistory(updatedHistory); saveUserData(updatedUser);
                        localStorage.setItem(`aichi_exam_history_${updatedUser.id}`, JSON.stringify(updatedHistory));
                        setCurrentPage('REVIEW');
                      }
                    }, isCorrect ? 500 : 1500);
                  }} disabled={!!lastAnswerFeedback} className={`bg-[#2a2a2a] p-3.5 rounded-xl border-2 text-center font-black text-sm shadow-xl transition-all ${lastAnswerFeedback ? (opt === q.correctAnswer ? 'bg-red-600 border-red-600 text-white scale-[1.02]' : 'opacity-20 grayscale border-zinc-700') : 'border-zinc-700 text-white active:bg-zinc-700'}`}>{opt}</button>
                ))}
              </div>
            </div>
          </div>
        );
      case 'SHOP':
        return (
          <div className="p-4 pt-6 space-y-4 page-enter pb-40 flex flex-col items-center">
            <div className="flex justify-between items-end w-full max-w-sm px-2">
              <h2 className="text-xl font-black text-zinc-800 uppercase tracking-tighter italic">Supplies</h2>
              <div className="bg-red-600 text-white px-4 py-1.5 rounded-full font-black text-xs shadow-xl">{user.points} PT</div>
            </div>
            <div className="grid gap-2.5 w-full max-w-sm px-1 overflow-y-auto max-h-[72vh] custom-scrollbar">
              {REWARDS.map(r => {
                const isUnlocked = user.unlockedRewards.includes(r.id);
                const isSecret = (r as any).secret && !isUnlocked;
                
                return (
                  <div key={r.id} className="bg-white p-3.5 rounded-2xl border-2 border-zinc-100 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="text-3xl flex-shrink-0">{isSecret ? '🔒' : r.emoji}</div>
                      <div className="text-left min-w-0">
                        <p className={`text-sm font-black text-zinc-800 leading-none mb-1 truncate ${isSecret ? 'blur-sm select-none' : ''}`}>
                          {isSecret ? '??????????' : r.name}
                        </p>
                        <p className={`text-[8px] font-bold text-zinc-400 italic line-clamp-2 leading-tight ${isSecret ? 'blur-[1px] select-none' : ''}`}>
                          {isSecret ? 'まだ秘密の強力なアイテム。ポイントを貯めて解放しよう。' : r.description}
                        </p>
                      </div>
                    </div>
                    <div className="ml-2 flex-shrink-0">
                      {isUnlocked ? (
                        user.equippedRewardId === r.id ? 
                          <span className="text-zinc-300 font-black text-[8px] uppercase">EQUIP</span> : 
                          <button onClick={() => saveUserData({...user, equippedRewardId: r.id})} className="bg-zinc-100 px-3 py-1.5 rounded-lg font-black text-[8px]">装備</button>
                      ) : (
                        <button 
                          onClick={() => { if (user.points >= r.cost) saveUserData({...user, points: user.points - r.cost, unlockedRewards: [...user.unlockedRewards, r.id], equippedRewardId: r.id}); }} 
                          className="bg-zinc-800 text-white px-3 py-1.5 rounded-lg font-black text-[8px]"
                        >
                          {r.cost}P
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      case 'REVIEW':
        return (
          <div className="p-4 pt-6 space-y-4 page-enter pb-32 flex flex-col items-center overflow-y-auto max-h-[calc(100vh-60px)] custom-scrollbar">
            <h2 className="text-xl font-black text-zinc-800 italic uppercase tracking-tight">Analysis</h2>
            
            <div className="w-full max-w-sm space-y-3.5 px-2">
              <div className="grid grid-cols-2 gap-3">
                 <div className="bg-zinc-800 text-white p-3.5 rounded-2xl text-center shadow-lg">
                    <p className="text-[7px] font-black opacity-40 uppercase tracking-widest">Total Pts</p>
                    <p className="text-lg font-black italic">{user.totalPoints}P</p>
                 </div>
                 <div className="bg-white border-2 border-zinc-100 p-3.5 rounded-2xl text-center shadow-sm">
                    <p className="text-[7px] font-black text-zinc-400 uppercase tracking-widest">Mastered</p>
                    <p className="text-lg font-black italic text-zinc-800">{masterCount}</p>
                 </div>
              </div>

              <div className="bg-white border-2 border-zinc-100 p-4 rounded-2xl shadow-sm">
                <h3 className="font-black text-zinc-800 text-[10px] mb-2 uppercase tracking-wider flex items-center gap-2">
                  <span>📅</span> 入試日の設定
                </h3>
                <input 
                  type="date" 
                  className="w-full bg-zinc-50 border border-zinc-200 p-3 rounded-xl font-black text-[11px] outline-none focus:border-red-500 transition-all appearance-none"
                  value={user.examDate || ""}
                  onChange={(e) => saveUserData({...user, examDate: e.target.value})}
                />
              </div>

              <div className="bg-white border-2 border-zinc-100 p-4 rounded-2xl shadow-sm">
                <h3 className="font-black text-zinc-800 text-[10px] mb-3 uppercase tracking-wider flex items-center gap-2">
                  <span>🎵</span> サウンド設定
                </h3>
                <div className="flex items-center justify-between">
                   <span className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">BGM ON/OFF</span>
                   <button 
                     onClick={() => { initAudio(); toggleBgm(); }} 
                     className={`px-6 py-2 rounded-full font-black text-[10px] transition-all shadow-md active:scale-95 ${isBgmPlaying ? 'bg-red-600 text-white' : 'bg-zinc-100 text-zinc-400'}`}
                   >
                      {isBgmPlaying ? 'ON' : 'OFF'}
                   </button>
                </div>
              </div>

              <div className="bg-red-50 p-4 rounded-2xl border-2 border-red-100 shadow-inner">
                 <div className="flex justify-between items-center mb-2">
                    <h3 className="font-black text-red-600 text-[10px] flex items-center gap-2 uppercase tracking-wider">
                      <span className="text-lg">⚠️</span> 克服リスト
                    </h3>
                    <span className="text-[8px] bg-red-600 text-white px-2 py-0.5 rounded-full font-black">
                      {weakWords.length}
                    </span>
                 </div>
                 {weakWords.length > 0 ? (
                   <>
                     <div className="space-y-1 mb-3 max-h-24 overflow-y-auto custom-scrollbar pr-1">
                        {weakWords.slice(0, 5).map(w => (
                          <div key={w.id} className="bg-white/90 p-2 rounded-lg flex justify-between items-center text-[9px] font-bold border border-red-50">
                             <span className="text-zinc-800 truncate pr-2">{w.word}</span>
                             <div className="flex items-center gap-2">
                               <MasteryStars level={user.mastery[user.id] || 0} />
                               <button onClick={() => handleSpeak(w.word)} className="text-sm">🔊</button>
                             </div>
                          </div>
                        ))}
                     </div>
                     <button onClick={() => startQuiz('EN_TO_JP', weakWords)} className="w-full bg-red-600 text-white py-3 rounded-xl font-black text-[9px] shadow-lg active:scale-95 transition-all">
                       集中特訓を開始
                     </button>
                   </>
                 ) : (
                   <p className="text-center py-2 text-[9px] font-black text-red-300 uppercase tracking-tighter">Perfect Mastery!</p>
                 )}
              </div>
            </div>
          </div>
        );
      default: return null;
    }
  };

  return (
    <div className="min-h-screen relative bg-[#fdfbf7] overflow-x-hidden">
      {currentPage !== 'LOGIN' && user && (
        <header className="px-5 py-2 flex justify-between items-center sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b-2 border-zinc-100 shadow-sm h-12">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navTo('HOME')}>
            <div className="w-7 h-7 bg-zinc-800 rounded-lg flex items-center justify-center text-sm shadow-lg relative transition-transform active:scale-110">
              🎯
              {isBgmPlaying && <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full animate-ping"></div>}
            </div>
            <div className="flex flex-col items-start leading-none min-w-0">
              <span className="text-[10px] font-black text-zinc-800 truncate max-w-[90px]">{user.nickname}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => { initAudio(); toggleBgm(); }} 
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-all shadow-sm active:scale-90 ${isBgmPlaying ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-100 text-zinc-300 border border-zinc-200'}`}
            >
              {isBgmPlaying ? '🎵' : '🔇'}
            </button>
            <div className="bg-red-50 px-2.5 py-1 rounded-full border border-red-100 font-black text-[8px] text-red-600 shadow-inner">
               {user.points}P
            </div>
          </div>
        </header>
      )}
      <main className="max-w-md mx-auto w-full">{renderContent()}</main>
      {currentPage !== 'LOGIN' && user && <Navigation current={currentPage} setPage={navTo} />}
      <style>{`
        .page-enter { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes resultPop { 0% { transform: scale(0.5); opacity: 0; } 20% { transform: scale(1.1); opacity: 1; } 80% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.3); opacity: 0; } }
        .animate-result-pop { animation: resultPop 1.3s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
        .custom-scrollbar::-webkit-scrollbar { width: 3px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e4e4e7; border-radius: 10px; }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(-5px); }
          50% { transform: translateY(5px); }
        }
        .animate-bounce-slow {
          animation: bounce-slow 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default App;
