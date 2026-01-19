
import { WordCard, QuizQuestion, StudyMode } from "../types";

// iOS/Safariでの音声再生を許可するためのフラグ
let isAudioUnlocked = false;

export const speakMessage = (text: string): void => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  // キューに残っている音声をすべてクリア（iOSで重要）
  window.speechSynthesis.cancel();

  const uttr = new SpeechSynthesisUtterance(text);
  
  // 英語か日本語かを判定
  const isEnglish = /^[A-Za-z\s,!?.]+$/.test(text);
  uttr.lang = isEnglish ? 'en-US' : 'ja-JP';
  uttr.rate = 0.9; 
  uttr.pitch = 1.0;
  uttr.volume = 1.0;

  // モバイルブラウザによってはボイスの読み込みに時間がかかるため、
  // 可能な限り明示的に指定
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    // 英語の場合は Google のボイスや iOS 標準のボイスを優先的に探す
    const targetVoice = voices.find(v => v.lang.startsWith(isEnglish ? 'en' : 'ja')) || voices[0];
    uttr.voice = targetVoice;
  }

  // 実行
  window.speechSynthesis.speak(uttr);
};

export const initAudio = () => {
  if (isAudioUnlocked) return;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      // 空のテキストを発話させて再生権限を奪取する
      const dummy = new SpeechSynthesisUtterance(" ");
      dummy.volume = 0;
      window.speechSynthesis.speak(dummy);
      isAudioUnlocked = true;
      console.log("SpeechSynthesis unlocked for mobile");
    } catch (e) {
      console.warn("Audio init failed", e);
    }
  }
};

export const generateQuizOffline = (words: WordCard[], mode: StudyMode, allWords: WordCard[]): QuizQuestion[] => {
  return words.map(target => {
    let question = "";
    let correct = "";
    let distractors: string[] = [];

    if (mode === 'EN_TO_JP') {
      question = `「${target.word}」の意味は？`;
      correct = target.meaning;
      const meaningPool = Array.from(new Set(allWords.map(w => w.meaning))).filter(m => m !== correct);
      distractors = meaningPool.sort(() => Math.random() - 0.5).slice(0, 3);
    } else {
      if (mode === 'JP_TO_EN') {
        question = `「${target.meaning}」を英語で？`;
      } else {
        const displaySentence = target.exampleSentence.replace(new RegExp(target.word, 'gi'), '_____');
        question = `空欄に入る単語は？\n"${displaySentence}"`;
      }
      correct = target.word;
      const wordPool = Array.from(new Set(allWords.map(w => w.word))).filter(w => w !== correct);
      distractors = wordPool.sort(() => Math.random() - 0.5).slice(0, 3);
    }

    const options = [correct, ...distractors].sort(() => Math.random() - 0.5);

    return {
      question,
      options,
      correctAnswer: correct,
      explanation: `${target.word} = ${target.meaning}`
    };
  });
};
