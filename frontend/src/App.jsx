import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import './i18n'; // Force i18n initialization
import Header from './components/Header';
import ImageModule from './components/ImageModule';
import VideoModule from './components/VideoModule';
import LiveModule from './components/LiveModule';
import { Image, Video, Radio, Database, Flame, Target, Zap } from 'lucide-react';

export default function App() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('image'); // image, video, live

  return (
    <div className="min-h-screen bg-emsi-dark-950 bg-gradient-to-b from-emsi-dark-900 via-emsi-dark-950 to-black text-slate-100 flex flex-col antialiased">
      {/* Premium Elegant Header */}
      <Header />

      {/* Main Workspace Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 md:py-8 flex flex-col md:flex-row gap-6">
        
        {/* Navigation Sidebar Panel */}
        <aside className="md:w-64 shrink-0 flex flex-col gap-4">
          <div className="glass-panel rounded-2xl p-4 border border-slate-800/80 space-y-2">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider pl-2 block mb-2">
              Menu principal
            </span>

            {/* Sidebar Buttons */}
            <button
              onClick={() => setActiveTab('image')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all duration-200 ${
                activeTab === 'image'
                  ? 'bg-gradient-to-r from-emsi-green-800 to-emsi-green-700 text-white border border-emsi-green-600/30 shadow-neon-green'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              <Image size={18} className={activeTab === 'image' ? 'text-emerald-400' : 'text-slate-450'} />
              <span>{t('nav.image')}</span>
            </button>

            <button
              onClick={() => setActiveTab('video')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all duration-200 ${
                activeTab === 'video'
                  ? 'bg-gradient-to-r from-emsi-green-800 to-emsi-green-700 text-white border border-emsi-green-600/30 shadow-neon-green'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              <Video size={18} className={activeTab === 'video' ? 'text-emerald-400' : 'text-slate-450'} />
              <span>{t('nav.video')}</span>
            </button>

            <button
              onClick={() => setActiveTab('live')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all duration-200 ${
                activeTab === 'live'
                  ? 'bg-gradient-to-r from-emsi-green-800 to-emsi-green-700 text-white border border-emsi-green-600/30 shadow-neon-green'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              <Radio size={18} className={activeTab === 'live' ? 'text-emerald-400 animate-pulse' : 'text-slate-450'} />
              <span>{t('nav.live')}</span>
            </button>
          </div>
        </aside>

        {/* Dynamic Display Panel */}
        <section className="flex-1 glass-panel rounded-3xl p-6 md:p-8 border border-slate-800/80 relative min-h-[450px]">
          {activeTab === 'image' && <ImageModule />}
          {activeTab === 'video' && <VideoModule />}
          {activeTab === 'live' && <LiveModule />}
        </section>
      </main>

      {/* Floating Telemetry Stats Footer Panel */}
      <footer className="glass-panel border-t border-slate-800/50 py-4 px-6 mt-6">
        <div className="max-w-7xl mx-auto flex flex-wrap gap-4 items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-500 tracking-wider uppercase">
            EMSI Soutenance PFA • 2026
          </span>
          
          <div className="flex flex-wrap gap-6 items-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Database size={14} className="text-amber-500" />
              <span>{t('stats.total_images')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Flame size={14} className="text-emerald-500" />
              <span>{t('stats.classes')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Target size={14} className="text-blue-500" />
              <span>{t('stats.map')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Zap size={14} className="text-purple-500" />
              <span>{t('stats.fps')}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
