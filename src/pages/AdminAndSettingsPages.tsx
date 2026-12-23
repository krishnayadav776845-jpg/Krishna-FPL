import React, { useState } from 'react';
import { Shield, Sun, Moon, Volume2, VolumeX, CheckCircle2, Palette, BookOpen, HelpCircle } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { updateRoomFields } from '../services/firestoreService';
import type { ThemeId } from '../types';
import { formatBudgetCompact, formatLakhs } from '../utils/format';
import { friendlyFirestoreMessage } from '../firebase';

export const AdminPanelPage: React.FC = () => {
  const { room, teams, history, isRoomAdmin, navigate, showToast } = useFpl();
  const [incInput, setIncInput] = useState(room?.defaultIncrementLakhs || 25);
  const [timerInput, setTimerInput] = useState(room?.timerSeconds || 20);

  if (!room || !isRoomAdmin) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Shield className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Admin Controls</h1>
        <p className="text-sm text-muted-ink">Only the room creator / Admin can access auctioneer configuration controls.</p>
        <button onClick={() => navigate('home')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Back to Home
        </button>
      </div>
    );
  }

  const saveQuickSettings = async () => {
    try {
      await updateRoomFields(room.code, {
        defaultIncrementLakhs: Math.max(5, Math.min(500, Number(incInput) || 25)),
        timerSeconds: Math.max(5, Math.min(120, Number(timerInput) || 20)),
      });
      showToast('Room auction settings updated!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <p className="text-xs text-muted-ink">Room {room.code} · Status: {room.status.toUpperCase()}</p>
        <h1 className="font-display text-4xl font-bold">Admin Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold">Auction Controls</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-muted-ink">Bid Increment (₹ Lakhs)</span>
              <input type="number" value={incInput} onChange={(e) => setIncInput(Number(e.target.value))} className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num text-sm" />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-muted-ink">Timer (seconds)</span>
              <input type="number" value={timerInput} onChange={(e) => setTimerInput(Number(e.target.value))} className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num text-sm" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void saveQuickSettings()} className="min-h-[42px] px-4 rounded-xl bg-accent font-semibold text-xs cursor-pointer">
              Save Settings
            </button>
            <button onClick={() => void updateRoomFields(room.code, { votingOpen: true, votingClosed: false, status: 'voting' })} className="min-h-[42px] px-4 rounded-xl border border-hairline text-xs font-medium cursor-pointer">
              Open Voting
            </button>
            <button onClick={() => void updateRoomFields(room.code, { votingOpen: false, votingClosed: true, status: 'completed' })} className="min-h-[42px] px-4 rounded-xl border border-hairline text-xs font-medium cursor-pointer">
              End Auction & Close Voting
            </button>
          </div>
        </div>

        <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold">Franchises ({teams.length}/{room.maxTeams})</h2>
          <div className="divide-y divide-hairline text-sm">
            {teams.map((t) => (
              <div key={t.teamId} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{t.name}</span>
                  <span className="text-xs text-muted-ink ml-2">{t.ownerName}</span>
                </div>
                <span className="font-mono-num text-xs text-accent">{formatBudgetCompact(t.budgetRemainingLakhs)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Auction History Log */}
      <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-2xl font-bold">Auction History ({history.length})</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-ink py-6 text-center">No SOLD or UNSOLD events yet.</p>
        ) : (
          <div className="divide-y divide-hairline text-sm">
            {history.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between">
                <span>
                  <strong>{h.playerName}</strong> <span className="text-xs text-muted-ink">({h.role})</span>
                </span>
                <span className={`font-mono-num text-xs font-semibold ${h.status === 'SOLD' ? 'text-emerald-500' : 'text-rose-400'}`}>
                  {h.status === 'SOLD' ? `SOLD · ${h.teamName} · ${formatLakhs(h.priceLakhs)}` : 'UNSOLD'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const THEME_OPTIONS: Array<{ id: ThemeId; name: string; swatch: string; desc: string }> = [
  { id: 'royal-gold', name: 'Royal Gold', swatch: 'linear-gradient(135deg, #0B132B, #D4AF37)', desc: 'Navy blue, metallic gold & crisp white' },
  { id: 'neon-cricket', name: 'Neon Cricket', swatch: 'linear-gradient(135deg, #064E3B, #10B981)', desc: 'Emerald green, teal & deep slate' },
  { id: 'purple-elite', name: 'Purple Elite', swatch: 'linear-gradient(135deg, #5B21B6, #EC4899)', desc: 'Royal purple, rose pink & white' },
  { id: 'stadium-blue', name: 'Stadium Blue', swatch: 'linear-gradient(135deg, #1D4ED8, #06B6D4)', desc: 'Royal blue, cyan & silver' },
];

export const SettingsPage: React.FC = () => {
  const { theme, setTheme, colorMode, setColorMode, soundEnabled, setSoundEnabled } = useFpl();

  return (
    <div className="space-y-6 pb-8 max-w-4xl">
      <div>
        <p className="text-xs text-muted-ink">Appearance, Audio, Rules & Mobile Testing Guide</p>
        <h1 className="font-display text-4xl font-bold">Website Settings</h1>
      </div>

      {/* 4 Selectable Themes */}
      <section className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-2xl font-bold flex items-center gap-2">
          <Palette className="w-5 h-5 text-accent" />
          Colour Themes
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {THEME_OPTIONS.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`p-4 rounded-2xl border text-left flex items-center gap-4 cursor-pointer transition-colors ${
                  active ? 'border-accent bg-elevated' : 'border-hairline hover:bg-elevated/60'
                }`}
              >
                <div className="w-12 h-12 rounded-xl shrink-0" style={{ background: t.swatch }} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    {t.name}
                    {active && <CheckCircle2 className="w-4 h-4 text-accent" />}
                  </p>
                  <p className="text-xs text-muted-ink">{t.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={() => setColorMode(colorMode === 'dark' ? 'light' : 'dark')}
            className="min-h-[44px] px-4 rounded-xl border border-hairline hover:bg-elevated text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            {colorMode === 'dark' ? <Sun className="w-4 h-4 text-accent" /> : <Moon className="w-4 h-4 text-accent" />}
            Switch to {colorMode === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="min-h-[44px] px-4 rounded-xl border border-hairline hover:bg-elevated text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-accent" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
            Auction Sounds: {soundEnabled ? 'On' : 'Muted'}
          </button>
        </div>
      </section>

      {/* Rules & Help Centre */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-surface border border-hairline rounded-2xl p-6 space-y-3 text-sm">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-accent" />
            Default Auction Rules
          </h2>
          <ul className="space-y-1.5 text-muted-ink list-disc pl-5">
            <li>6 team-owner slots, default ₹100 Crore purse per franchise.</li>
            <li>11 to 15 players per squad, max 4 overseas, min 1 wicketkeeper.</li>
            <li>Default minimum bid increment: ₹25 Lakhs.</li>
            <li>Live bids are verified atomically inside Firestore transactions.</li>
            <li>Automatic team rating (70%) + Friends voting (30%) = Champion score.</li>
          </ul>
        </section>

        <section className="bg-surface border border-hairline rounded-2xl p-6 space-y-3 text-sm">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-accent" />
            Inviting All 6 Friends on Mobile
          </h2>
          <ol className="space-y-1.5 text-muted-ink list-decimal pl-5">
            <li>Share the app link over WhatsApp with your 5 friends.</li>
            <li>Each friend signs in using Google on their Android/iPhone browser.</li>
            <li>Open <strong>Join Room</strong>, enter your room code (e.g. FPL2027), and register a franchise.</li>
            <li>Wait for all 6 slots to turn Ready in the Waiting Room, then open <strong>Live Auction</strong>.</li>
            <li>If a phone briefly loses signal, refreshing automatically resyncs the exact player, bid, and wallets.</li>
          </ol>
        </section>
      </div>
    </div>
  );
};
