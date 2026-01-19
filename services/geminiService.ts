
import { WordCard, QuizQuestion, StudyMode } from "../types";

export const speakMessage = (text: string): void => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  // 重要：iOS/Safari対策。
  // 以前の発話を即座にキャンセル（これ自体もユーザー操作のコンテキストで行う必要がある）
  window.speechSynthesis.cancel();

  // 1. 新しい発話オブジェクトを作成
  const uttr = new SpeechSynthesisUtterance(text);
  
  // 2. 言語判定
  const isEnglish = /^[A-Za-z\s,!?.]+$/.test(text);
  uttr.lang = isEnglish ? 'en-US' : 'ja-JP';
  uttr.rate = 0.9; // 少しゆっくりめに
  uttr.pitch = 1.0;
  uttr.volume = 1.0;

  // 3. ボイスの選択（同期的に取得できる範囲で）
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    const targetVoice = voices.find(v => v.lang.startsWith(isEnglish ? 'en' : 'ja'));
    if (targetVoice) uttr.voice = targetVoice;
  }

  // 4. 即時再生
  // setTimeoutなどを使わず、clickイベントのスタック内で直接呼び出す
  window.speechSynthesis.speak(uttr);
};

export const initAudio = () => {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    // 初回のユーザーインタラクションで空の発話をしてロックを解除
    try {
      window.speechSynthesis.cancel();
      const dummy = new SpeechSynthesisUtterance(" ");
      dummy.volume = 0;
      window.speechSynthesis.speak(dummy);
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
