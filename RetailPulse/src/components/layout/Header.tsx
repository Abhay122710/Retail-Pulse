import React, { useState, useRef, useEffect } from 'react';
import { getStorefrontUrls } from '../../utils/storefrontUrls';
import { useDashboard } from '../../context/DashboardContext';
import type { DashboardTab } from '../../types';
import { 
  Menu, 
  X,
  Settings,
  Sun,
  Moon,
  ShoppingBag,
  Cpu,
  ExternalLink,
  ChevronDown,
  Sparkles,
  BarChart3,
  TrendingUp,
  FileText
} from 'lucide-react';

const MAIN_NAV_ITEMS: Array<{ id: DashboardTab; label: string; icon: any; aliases: string[] }> = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3, aliases: ['overview'] },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp, aliases: ['predictive'] },
  { id: 'reports', label: 'Reports', icon: FileText, aliases: [] },
  { id: 'ai-insights', label: 'AI Insights', icon: Sparkles, aliases: ['pulse-ai'] }
];

export const Header: React.FC = () => {
  const { shoppulseUrl, techmartUrl } = getStorefrontUrls();
  const { 
    activeTab, 
    setActiveTab, 
    selectedSource, 
    selectSource,
    isConnectorConnected,
    theme,
    toggleTheme
  } = useDashboard();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storesDropdownOpen, setStoresDropdownOpen] = useState(false);
  const storesDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (storesDropdownRef.current && !storesDropdownRef.current.contains(event.target as Node)) {
        setStoresDropdownOpen(false);
      }
    };
    if (storesDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [storesDropdownOpen]);

  const isDark = theme === 'dark';

  const isTabActive = (item: typeof MAIN_NAV_ITEMS[0]) => {
    return activeTab === item.id || item.aliases.includes(activeTab);
  };

  return (
    <header className="w-full pb-4 border-b border-neutral-100 dark:border-white/10 mb-6 space-y-4 select-none">
      
      {/* Top Header Bar */}
      <div className="flex items-center justify-between gap-3">
        
        {/* Brand Logo Chip */}
        <div className="flex items-center gap-3">
          <div 
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/15 shadow-sm hover:shadow-md transition-all cursor-pointer group"
            title="RetailPulse Major Project Dashboard"
          >
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black text-white bg-gradient-to-tr from-indigo-600 to-violet-500 shadow-sm">
              %
            </div>
            <span className="text-sm font-extrabold tracking-tight text-neutral-950 dark:text-white font-heading">
              Retail
              <span className="font-light text-neutral-400 dark:text-white/40 ml-1 text-xs">
                Pulse
              </span>
            </span>
            <span 
              className={`w-2 h-2 rounded-full ${isConnectorConnected ? 'bg-emerald-500 animate-pulse' : 'bg-emerald-500'}`} 
              title={isConnectorConnected ? 'Live Pipeline Connected' : 'Browser Storage Bus Active'} 
            />
          </div>

          {/* Quick Store Filter (Mobile/Tablet compact indicator) */}
          <div className="hidden sm:flex items-center bg-neutral-100/80 dark:bg-white/5 rounded-full p-0.5 border border-neutral-200/60 dark:border-white/10 text-[11px] font-medium">
            {(['ALL SOURCES', 'ShopPulse', 'TechMart'] as const).map((src) => (
              <button
                key={src}
                onClick={() => selectSource(src)}
                className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  selectedSource === src
                    ? 'bg-white dark:bg-white/15 text-neutral-900 dark:text-white font-bold shadow-2xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {src === 'ALL SOURCES' ? 'All Stores' : src}
              </button>
            ))}
          </div>
        </div>

        {/* CENTER: Exactly Four Primary Navigation Sections */}
        <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-neutral-100/90 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 shadow-2xs">
          {MAIN_NAV_ITEMS.map((item) => {
            const active = isTabActive(item);
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black font-extrabold shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white font-medium hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'opacity-100' : 'opacity-70'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* RIGHT CONTROLS: Open Stores Dropdown + Settings + Theme Switcher */}
        <div className="flex items-center gap-2">
          
          {/* Secondary Control 1: Open Stores Dropdown */}
          <div className="relative" ref={storesDropdownRef}>
            <button
              onClick={() => setStoresDropdownOpen(!storesDropdownOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/15 shadow-2xs hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all cursor-pointer text-neutral-800 dark:text-neutral-200"
              title="Launch demo storefronts in browser"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-indigo-500" />
              <span>Open Stores</span>
              <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${storesDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {storesDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/15 shadow-xl py-2 z-50 animate-fadeIn">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  Connected Storefronts
                </div>
                
                <a
                  href={shoppulseUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setStoresDropdownOpen(false)}
                  className="flex items-center justify-between px-3 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400">
                      <ShoppingBag size={13} />
                    </div>
                    <div>
                      <div className="font-bold">ShopPulse</div>
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Apparel & Lifestyle</div>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-neutral-400" />
                </a>

                <a
                  href={techmartUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setStoresDropdownOpen(false)}
                  className="flex items-center justify-between px-3 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400">
                      <Cpu size={13} />
                    </div>
                    <div>
                      <div className="font-bold">TechMart</div>
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Electronics & Tech</div>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-neutral-400" />
                </a>
              </div>
            )}
          </div>

          {/* Secondary Control 2: Settings (Data & Connection) */}
          <button
            onClick={() => setActiveTab('settings')}
            className={`p-1.5 rounded-full border transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-black border-neutral-900 dark:border-white shadow-sm'
                : 'bg-white/80 dark:bg-neutral-900 border-neutral-200/80 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
            }`}
            title="Settings: Data & Connection"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Theme Switcher Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-full border border-neutral-200/80 dark:border-white/15 bg-white/80 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all cursor-pointer"
            title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
          </button>

          {/* Mobile Menu Toggle Button */}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-full border border-neutral-200/80 dark:border-white/15 bg-white/80 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all cursor-pointer"
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>

      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden p-3 rounded-2xl bg-neutral-100/95 dark:bg-neutral-900/95 border border-neutral-200 dark:border-white/15 space-y-2 animate-fadeIn">
          <div className="grid grid-cols-2 gap-2">
            {MAIN_NAV_ITEMS.map((item) => {
              const active = isTabActive(item);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-black shadow-sm'
                      : 'bg-white dark:bg-white/5 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-neutral-200 dark:border-white/10 flex items-center justify-between">
            <button
              onClick={() => {
                setActiveTab('settings');
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/10 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Data & Connection</span>
            </button>
          </div>
        </div>
      )}

    </header>
  );
};
