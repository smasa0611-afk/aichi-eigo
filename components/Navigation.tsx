
import React from 'react';
import { AppState } from '../types';

interface NavigationProps {
  current: AppState;
  setPage: (page: AppState) => void;
}

const Navigation: React.FC<NavigationProps> = ({ current, setPage }) => {
  const items = [
    { id: 'HOME', icon: '🏠', label: '机' },
    { id: 'LEARN', icon: '📓', label: '特訓' },
    { id: 'RANKING', icon: '📈', label: '順位' },
    { id: 'SHOP', icon: '🎒', label: '装備' },
    { id: 'REVIEW', icon: '📊', label: '分析' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t-2 border-zinc-100 px-2 py-4 flex justify-around items-center z-50 shadow-[0_-10px_30px_rgba(0,0,0,0.05)]">
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => setPage(item.id as AppState)}
          className={`flex flex-col items-center transition-all flex-1 ${
            current === item.id ? 'text-zinc-900 scale-105' : 'text-zinc-300 hover:text-zinc-500'
          }`}
        >
          <span className="text-2xl mb-1">{item.icon}</span>
          <span className="text-[11px] font-black tracking-tighter leading-none">{item.label}</span>
          {current === item.id && (
            <div className="w-5 h-1 bg-red-600 rounded-full mt-2 animate-pulse"></div>
          )}
        </button>
      ))}
    </nav>
  );
};

export default Navigation;
