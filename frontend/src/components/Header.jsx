import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Cpu, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';

export default function Header() {
  const { t, i18n } = useTranslation();
  const [serverStatus, setServerStatus] = useState('disconnected'); // connected, fallback, disconnected
  const [modelName, setModelName] = useState('');

  // Check backend health periodically
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch('http://localhost:8000/health');
        if (response.ok) {
          const data = await response.json();
          if (data.model?.is_custom) {
            setServerStatus('connected');
            setModelName(data.model.name);
          } else {
            setServerStatus('fallback');
            setModelName('yolov8s.pt (COCO)');
          }
        } else {
          setServerStatus('disconnected');
        }
      } catch (error) {
        setServerStatus('disconnected');
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(nextLang);
  };

  return (
    <header className="glass-panel border-b border-slate-800/80 sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
      {/* Brand Logo & Title */}
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
            {t('header.title')}
          </h1>
          <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
            <span className="text-emerald-500 font-semibold">{t('header.subtitle')}</span>
            <span className="text-slate-600">•</span>
            <span>{t('header.tagline')}</span>
          </p>
        </div>
      </div>

      {/* Stats, Health & Language Switcher */}
      <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
        {/* Server Connection Status Indicator */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
          serverStatus === 'connected' 
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
            : serverStatus === 'fallback'
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {serverStatus === 'connected' && (
            <>
              <CheckCircle size={14} className="animate-pulse" />
              <span>{t('common.server_connected')} ({modelName})</span>
            </>
          )}
          {serverStatus === 'fallback' && (
            <>
              <AlertTriangle size={14} className="animate-bounce" />
              <span>{t('common.server_fallback')}</span>
            </>
          )}
          {serverStatus === 'disconnected' && (
            <>
              <XCircle size={14} />
              <span>{t('common.server_disconnected')}</span>
            </>
          )}
        </div>

        {/* Premium Language Switcher Pill */}
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/60 hover:bg-slate-800 hover:border-slate-500 text-slate-300 hover:text-white transition-all text-xs font-semibold"
        >
          <Globe size={14} />
          <span>{i18n.language.toUpperCase()}</span>
        </button>
      </div>
    </header>
  );
}
