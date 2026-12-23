import React from 'react';
import { Gavel, Trophy, Users, Bot, ShieldCheck, BarChart3, ArrowRight } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { GENERATED_ASSETS } from '../types';
import { formatBudgetCompact } from '../utils/format';

export const HomePage: React.FC = () => {
  const { user, signInGoogle, navigate, room, teams, myTeam } = useFpl();

  const logoSrc = room?.fplLogoUrl || GENERATED_ASSETS.logo;

  const features = [
    {
      icon: Gavel,
      title: 'Live 6-Owner Auction',
      desc: 'Real-time synchronized bidding across six mobile phones with atomic wallet deductions and countdown timers.',
      action: () => navigate('auction'),
      cta: 'Open Auction',
    },
    {
      icon: Bot,
      title: 'AI Cricket Assistant',
      desc: 'Scouting summaries, player comparisons, weakness detection, and Playing XI advice powered by Gemini.',
      action: () => navigate('ai-assistant'),
      cta: 'Open Assistant',
    },
    {
      icon: BarChart3,
      title: 'Ratings & Comparisons',
      desc: 'Transparent 100-point team rating formula with Chart.js bar and radar charts across all six franchises.',
      action: () => navigate('comparison'),
      cta: 'Compare Teams',
    },
    {
      icon: Trophy,
      title: 'Voting & Match Simulator',
      desc: 'Fair friend voting (70/30 champion blend) plus simulated T20 scorecards, commentary, and points table.',
      action: () => navigate('simulator'),
      cta: 'Simulate Match',
    },
  ];

  return (
    <div className="space-y-10 pb-8">
      {/* Hero Banner with Floodlit Stadium */}
      <section className="relative rounded-3xl overflow-hidden border border-hairline min-h-[380px] lg:min-h-[440px] flex items-end">
        <img
          src={GENERATED_ASSETS.heroStadium}
          alt="Floodlit cricket stadium at night"
          className="absolute inset-0 w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050914] via-[#050914]/70 to-[#050914]/25" />

        <div className="relative z-10 w-full p-6 md:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={logoSrc}
                alt="FPL Crest"
                className="w-12 h-12 rounded-xl object-cover border border-amber-400/40"
                referrerPolicy="no-referrer"
              />
              <span className="text-xs font-semibold tracking-wider uppercase text-amber-300">
                Six Friends · One Trophy · Real-Time Auction
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.03]">
              Friends Premier League
            </h1>

            <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
              Create your private franchise, join from six phones with a room code, bid live with ₹100 Cr purses, compare team ratings, vote fairly, and crown the FPL Champion.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <>
                  <button
                    onClick={() => navigate(room ? 'waiting-room' : 'create-room')}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-accent font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <span>{room ? `Return to ${room.code}` : 'Create Auction Room'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => navigate('login')}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-medium text-sm whitespace-nowrap cursor-pointer"
                  >
                    Join with Room Code
                  </button>
                </>
              ) : (
                <button
                  onClick={() => void signInGoogle()}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-accent font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <span>Sign in with Google</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {room && (
            <div className="bg-black/55 backdrop-blur-md border border-white/15 rounded-2xl p-5 min-w-[260px] text-white space-y-2">
              <p className="text-xs text-slate-300">Active Room · {room.status.toUpperCase()}</p>
              <p className="font-display text-3xl font-bold tracking-wide text-amber-300 font-mono-num">{room.code}</p>
              <p className="text-xs text-slate-300">
                {teams.length}/{room.maxTeams} Owners Joined · Purse {formatBudgetCompact(room.budgetPerTeamLakhs)}
              </p>
              <div className="pt-2 flex gap-2">
                <button
                  onClick={() => navigate(myTeam ? 'auction' : 'register-team')}
                  className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-accent text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {myTeam ? 'Enter Live Stage' : 'Register Team'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Compact League Specs Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Franchise Slots', value: '6 Owners' },
          { label: 'Default Purse', value: '₹100.00 Cr' },
          { label: 'Squad Limits', value: '11–15 Players' },
          { label: 'Champion Formula', value: '70% Auto / 30% Vote' },
        ].map((stat) => (
          <div key={stat.label} className="bg-surface border border-hairline rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-muted-ink">{stat.label}</p>
            <p className="font-display text-2xl sm:text-3xl font-bold mt-1 font-mono-num">{stat.value}</p>
          </div>
        ))}
      </section>

      {/* Platform Pillars + Championship Poster Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <button
                key={f.title}
                onClick={f.action}
                className="text-left bg-surface border border-hairline rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-accent/50 transition-colors cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-elevated flex items-center justify-center text-accent">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-2xl font-bold">{f.title}</h2>
                  <p className="text-sm text-muted-ink leading-relaxed">{f.desc}</p>
                </div>
                <span className="text-xs font-semibold text-accent inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  {f.cta}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-4 relative rounded-2xl overflow-hidden border border-hairline min-h-[320px] flex items-end">
          <img
            src={GENERATED_ASSETS.trophyPoster}
            alt="FPL Championship Trophy"
            className="absolute inset-0 w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="relative z-10 p-6 text-white space-y-2">
            <p className="text-xs text-amber-300 font-semibold">Official League Trophy</p>
            <h3 className="font-display text-3xl font-bold">Season Archive & Hall of Fame</h3>
            <p className="text-xs text-slate-300">Every season champion is crowned with confetti celebration and saved permanently.</p>
            <button
              onClick={() => navigate('hall-of-fame')}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              View Hall of Fame <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Quick Checklist for 6 Friends */}
      <section className="bg-surface border border-hairline rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-hairline">
          <h2 className="font-display text-2xl font-bold">How Six Friends Play Together</h2>
          <span className="text-xs text-muted-ink">Works on Android, iOS & Desktop</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5 text-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-accent" />
              <span>01. Admin Creates Room</span>
            </div>
            <p className="text-muted-ink">Sign in with Google, customize rules or keep defaults (₹100 Cr, 11–15 players, max 4 overseas), and share the room code.</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <Users className="w-4 h-4 text-accent" />
              <span>02. Friends Join & Register</span>
            </div>
            <p className="text-muted-ink">All six owners enter the room code, pick franchise names, colors, and emblems, then tap Ready in the Waiting Room.</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <Gavel className="w-4 h-4 text-accent" />
              <span>03. Bid, Compare & Crown</span>
            </div>
            <p className="text-muted-ink">Place live bids simultaneously, build Playing XIs, compare ratings, vote fairly, simulate T20 matches, and declare the Champion.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
