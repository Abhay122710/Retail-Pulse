import React from 'react';
import { DashboardProvider, useDashboard } from './context/DashboardContext';
import { Header } from './components/layout/Header';
import { FooterTicker } from './components/layout/FooterTicker';
import { LiveBackground } from './components/layout/LiveBackground';

import { OverviewPage } from './pages/OverviewPage';
import { PredictiveAnalyticsPage } from './pages/PredictiveAnalyticsPage';
import { BusinessReportsPage } from './pages/BusinessReportsPage';
import { PulseAIPage } from './pages/PulseAIPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';

const MainDashboardContent: React.FC = () => {
  const { activeTab, theme } = useDashboard();
  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen relative overflow-hidden transition-colors duration-500 font-sans ${
      isDark 
        ? 'dark bg-black text-white' 
        : 'bg-[#F0F3F8] text-neutral-900'
    }`}>
      
      {/* Dynamic Animated Ambient Background */}
      <LiveBackground />

      {/* Main Container */}
      <div className="relative z-20 max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        
        {/* Main Floating Glass Bento Card */}
        <div className={`rounded-[32px] sm:rounded-[40px] backdrop-blur-2xl transition-all duration-300 p-5 sm:p-8 lg:p-10 ${
          isDark
            ? 'bg-[#0A0A0A]/95 border border-white/10 shadow-[0_30px_90px_rgba(0,0,0,1)] text-white'
            : 'bg-white/95 border border-neutral-200/80 shadow-[0_20px_70px_-15px_rgba(15,23,42,0.06)] text-neutral-900'
        }`}>
          
          {/* Top Header inside the Card */}
          <Header />

          {/* Dynamic Content Views: Exactly Four Primary Sections + Settings */}
          <main className="mt-4">
            {activeTab === 'dashboard' || activeTab === 'overview' ? (
              <OverviewPage />
            ) : activeTab === 'forecast' || activeTab === 'predictive' ? (
              <PredictiveAnalyticsPage />
            ) : activeTab === 'reports' ? (
              <BusinessReportsPage />
            ) : activeTab === 'ai-insights' || activeTab === 'pulse-ai' ? (
              <PulseAIPage />
            ) : activeTab === 'settings' ? (
              <SettingsPage />
            ) : (
              <OverviewPage />
            )}
          </main>

          {/* Integrated Bottom Ticker */}
          <div className={`mt-10 pt-6 border-t ${
            isDark ? 'border-white/10' : 'border-neutral-100'
          }`}>
            <FooterTicker />
          </div>

        </div>

      </div>

    </div>
  );
};

const AppContent: React.FC = () => {
  const { isAuthenticated } = useDashboard();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return <MainDashboardContent />;
};

export function App() {
  return (
    <DashboardProvider>
      <AppContent />
    </DashboardProvider>
  );
}

export default App;
