import React, { useState } from 'react';
import {
  Home,
  Gavel,
  Users,
  Database,
  Bot,
  BarChart3,
  Vote,
  Swords,
  Trophy,
  Award,
  Shield,
  Settings,
  ClipboardList,
  Menu,
  X,
  Bell,
  KeyRound,
  PlusCircle,
  UserPlus,
  Calendar,
  Table2,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FplProvider, useFpl } from './context/FplContext';
import { GENERATED_ASSETS, type PageId } from './types';
import { HomePage } from './pages/HomePage';
import { CreateRoomPage, LoginJoinPage } from './pages/JoinAndCreatePages';
import { WaitingRoomPage } from './pages/WaitingRoomPage';
import { RegisterTeamPage } from './pages/RegisterTeamPage';
import { LiveAuctionPage } from './pages/LiveAuctionPage';
import { PlayerDatabasePage } from './pages/PlayerDatabasePage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { MyTeamPage } from './pages/MyTeamPage';
import { PlayingXiPage } from './pages/PlayingXiPage';
import { TeamComparisonPage } from './pages/TeamComparisonPage';
import { FriendsVotingPage } from './pages/FriendsVotingPage';
import { MatchSimulatorPage } from './pages/MatchSimulatorPage';
import { HallOfFamePage, LeaderboardPage } from './pages/LeaderboardAndHofPages';
import { AdminPanelPage, SettingsPage } from './pages/AdminAndSettingsPages';

const NAV_GROUPS: Array<{ title: string; items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> }> = [
  {
    title: 'Auction',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'login', label: 'Join Room', icon: KeyRound },
      { id: 'create-room', label: 'Create Room', icon: PlusCircle },
      { id: 'waiting-room', label: 'Waiting Room', icon: Users },
      { id: 'register-team', label: 'Register Team', icon: UserPlus },
      { id: 'auction', label: 'Live Auction', icon: Gavel },
    ],
  },
  {
    title: 'Squads & AI',
    items: [
      { id: 'players', label: 'Player Database', icon: Database },
      { id: 'ai-assistant', label: 'AI Assistant', icon: Bot },
      { id: 'my-team', label: 'My Team', icon: Users },
      { id: 'playing-xi', label: 'Playing XI', icon: ClipboardList },
      { id: 'comparison', label: 'Comparison', icon: BarChart3 },
    ],
  },
  {
    title: 'League',
    items: [
      { id: 'voting', label: 'Friends Voting', icon: Vote },
      { id: 'simulator', label: 'Match Simulator', icon: Swords },
      { id: 'fixtures', label: 'Fixtures', icon: Calendar },
      { id: 'points-table', label: 'Points Table', icon: Table2 },
      { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
      { id: 'hall-of-fame', label: 'Hall of Fame', icon: Award },
    ],
  },
  {
    title: 'System',
    items: [
      { id: 'admin', label: 'Admin Panel', icon: Shield },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const AppShell: React.FC = () => {
  const {
    user,
    authReady,
    signInGoogle,
    activePage,
    navigate,
    room,
    notifications,
    toasts,
    dismissToast,
  } = useFpl();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const go = (id: PageId) => {
    navigate(id);
    setDrawerOpen(false);
    setNotifOpen(false);
  };

  const renderPage = () => {
    switch (activePage) {
      case 'home': return <HomePage />;
      case 'login': return <LoginJoinPage />;
      case 'create-room': return <CreateRoomPage />;
      case 'waiting-room': return <WaitingRoomPage />;
      case 'register-team': return <RegisterTeamPage />;
      case 'auction': return <LiveAuctionPage />;
      case 'players': return <PlayerDatabasePage />;
      case 'ai-assistant': return <AiAssistantPage />;
      case 'my-team': return <MyTeamPage />;
      case 'playing-xi': return <PlayingXiPage />;
      case 'comparison': return <TeamComparisonPage />;
      case 'voting': return <FriendsVotingPage />;
      case 'simulator': return <MatchSimulatorPage initialTab="sim" />;
      case 'fixtures': return <MatchSimulatorPage initialTab="fixtures" />;
      case 'points-table': return <MatchSimulatorPage initialTab="table" />;
      case 'leaderboard': return <LeaderboardPage />;
      case 'hall-of-fame': return <HallOfFamePage />;
      case 'admin': return <AdminPanelPage />;
      case 'settings': return <SettingsPage />;
      default: return <HomePage />;
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas text-main flex items-center justify-center">
        <div className="text-center space-y-3">
          <img
            src={GENERATED_ASSETS.logo}
            alt="FPL Crest"
            className="w-16 h-16 rounded-2xl mx-auto object-cover border border-accent/40"
          />
          <p className="font-display text-2xl font-bold">Loading Friends Premier League...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-main flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-surface/90 backdrop-blur-md border-b border-hairline px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8 no-print">
        <button
          onClick={() => go('home')}
          className="font-display text-xl md:text-2xl font-bold tracking-wide text-main whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
        >
          <img
            src={room?.fplLogoUrl || GENERATED_ASSETS.logo}
            alt="FPL"
            className="w-7 h-7 md:w-8 md:h-8 rounded-lg object-cover border border-accent/40"
            referrerPolicy="no-referrer"
          />
          <span>FPL</span>
        </button>

        {/* Desktop 5-link center nav */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted-ink">
          {[
            { id: 'auction' as PageId, label: 'Live Auction' },
            { id: 'players' as PageId, label: 'Players' },
            { id: 'my-team' as PageId, label: 'My Team' },
            { id: 'comparison' as PageId, label: 'Compare' },
            { id: 'leaderboard' as PageId, label: 'Standings' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activePage === item.id ? 'text-accent font-semibold' : 'hover:text-main'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {room && (
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-elevated flex items-center justify-center relative cursor-pointer"
              aria-label="Room notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent" />
              )}
            </button>
          )}
          <button
            onClick={() => (user ? go('waiting-room') : void signInGoogle())}
            className="min-h-[36px] md:min-h-[40px] px-3.5 md:px-4 rounded-xl bg-accent text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? (room ? room.code : 'Rooms') : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Content Layout: Desktop Rail + Viewport */}
      <div className="flex-1 flex w-full max-w-[1440px] mx-auto">
        <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-hairline p-4 gap-5 overflow-y-auto sticky top-16 h-[calc(100vh-4rem)] no-print">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-ink mb-1.5">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => go(item.id)}
                    className={`w-full min-h-[38px] px-3 rounded-xl text-sm flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-accent font-semibold'
                        : 'text-muted-ink hover:text-main hover:bg-elevated'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 pb-24 lg:pb-10">
          {renderPage()}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (compact 56px thumb zone) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-surface/95 backdrop-blur-md border-t border-hairline grid grid-cols-5 items-center no-print">
        {[
          { id: 'home' as PageId, label: 'Home', icon: Home },
          { id: 'auction' as PageId, label: 'Auction', icon: Gavel },
          { id: 'my-team' as PageId, label: 'Team', icon: Users },
          { id: 'players' as PageId, label: 'Players', icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-accent' : 'text-muted-ink'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setDrawerOpen(true)}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-muted-ink cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">More</span>
        </button>
      </nav>

      {/* Mobile Slide-Up Menu Sheet */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end">
          <div className="w-full max-h-[82vh] bg-surface rounded-t-3xl border-t border-hairline p-5 overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">All FPL Sections</h2>
              <button onClick={() => setDrawerOpen(false)} className="p-2 rounded-xl bg-elevated cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-ink">{group.title}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => go(item.id)}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                          activePage === item.id ? 'bg-accent' : 'bg-elevated text-main'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notifications Popover */}
      {notifOpen && (
        <div className="fixed top-14 md:top-16 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] bg-surface border border-hairline rounded-2xl shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold">Live Activity</h3>
            <button onClick={() => setNotifOpen(false)} className="p-1 rounded-lg hover:bg-elevated cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-hairline">
            {notifications.length === 0 ? (
              <p className="text-xs text-muted-ink py-4 text-center">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="py-2.5 text-xs space-y-0.5">
                  <p className="font-semibold text-main">{n.title}</p>
                  <p className="text-muted-ink">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <button
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`text-left px-4 py-3 rounded-xl text-xs font-semibold shadow-xl border cursor-pointer ${
              t.kind === 'error'
                ? 'bg-rose-950 border-rose-500/50 text-rose-200'
                : t.kind === 'success'
                ? 'bg-emerald-950 border-emerald-500/50 text-emerald-200'
                : 'bg-surface border-hairline text-main'
            }`}
          >
            {t.message}
          </button>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FplProvider>
        <AppShell />
      </FplProvider>
    </ErrorBoundary>
  );
}
