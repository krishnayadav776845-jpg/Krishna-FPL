import React, { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Radar } from 'react-chartjs-2';
import { BarChart3 } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { calculateTeamRating } from '../utils/ratings';
import { formatBudgetCompact } from '../utils/format';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

export const TeamComparisonPage: React.FC = () => {
  const { room, teams, soldPlayers, navigate, colorMode } = useFpl();
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');

  const ratings = useMemo(() => {
    return teams
      .map((t) => ({
        team: t,
        rating: calculateTeamRating(
          t,
          soldPlayers.filter((p) => p.teamId === t.teamId),
          room?.minSquadSize || 11,
          room?.maxOverseas || 4
        ),
      }))
      .sort((a, b) => b.rating.overallScore - a.rating.overallScore);
  }, [teams, soldPlayers, room?.minSquadSize, room?.maxOverseas]);

  if (!room || teams.length === 0) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <BarChart3 className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Team Comparison Centre</h1>
        <p className="text-sm text-muted-ink">Join a room with registered teams to compare automatic squad ratings.</p>
        <button onClick={() => navigate('login')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Join Room
        </button>
      </div>
    );
  }

  const pickA = ratings.find((r) => r.team.teamId === teamAId) || ratings[0];
  const pickB = ratings.find((r) => r.team.teamId === teamBId) || ratings[1] || ratings[0];

  const textColor = colorMode === 'dark' ? '#cbd5e1' : '#334155';
  const gridColor = colorMode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

  const bestBat = [...ratings].sort((a, b) => b.rating.battingScore - a.rating.battingScore)[0];
  const bestBowl = [...ratings].sort((a, b) => b.rating.bowlingScore - a.rating.bowlingScore)[0];
  const bestAr = [...ratings].sort((a, b) => b.rating.allRounderScore - a.rating.allRounderScore)[0];
  const bestBal = [...ratings].sort((a, b) => b.rating.balanceScore - a.rating.balanceScore)[0];

  const barData = {
    labels: ratings.map((r) => r.team.shortCode),
    datasets: [
      { label: 'Batting (/30)', data: ratings.map((r) => r.rating.battingScore), backgroundColor: '#D4AF37' },
      { label: 'Bowling (/30)', data: ratings.map((r) => r.rating.bowlingScore), backgroundColor: '#3B82F6' },
      { label: 'All-Rounders (/20)', data: ratings.map((r) => r.rating.allRounderScore), backgroundColor: '#10B981' },
      { label: 'WK + Balance (/20)', data: ratings.map((r) => r.rating.wicketkeeperScore + r.rating.balanceScore), backgroundColor: '#A855F7' },
    ],
  };

  const radarData = {
    labels: ['Batting (30)', 'Bowling (30)', 'All-Round (20)', 'WK (10)', 'Balance (10)'],
    datasets: [
      {
        label: pickA.team.name,
        data: [
          pickA.rating.battingScore,
          pickA.rating.bowlingScore,
          pickA.rating.allRounderScore,
          pickA.rating.wicketkeeperScore,
          pickA.rating.balanceScore,
        ],
        backgroundColor: `${pickA.team.primaryColor}33`,
        borderColor: pickA.team.primaryColor,
        borderWidth: 2,
      },
      {
        label: pickB.team.name,
        data: [
          pickB.rating.battingScore,
          pickB.rating.bowlingScore,
          pickB.rating.allRounderScore,
          pickB.rating.wicketkeeperScore,
          pickB.rating.balanceScore,
        ],
        backgroundColor: `${pickB.team.primaryColor}33`,
        borderColor: pickB.team.primaryColor,
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <p className="text-xs text-muted-ink">Transparent 100-Point Formula · Batting 30 / Bowling 30 / All-Rounder 20 / WK 10 / Balance 10 (Non-Official Ratings)</p>
        <h1 className="font-display text-4xl font-bold">Team Comparison Centre</h1>
      </div>

      {/* Category Leaders */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Strongest Batting', item: bestBat, score: `${bestBat.rating.battingScore}/30` },
          { label: 'Strongest Bowling', item: bestBowl, score: `${bestBowl.rating.bowlingScore}/30` },
          { label: 'Best All-Rounders', item: bestAr, score: `${bestAr.rating.allRounderScore}/20` },
          { label: 'Best Balanced', item: bestBal, score: `${bestBal.rating.balanceScore}/10` },
        ].map((c) => (
          <div key={c.label} className="bg-surface border border-hairline rounded-2xl p-4">
            <p className="text-xs text-muted-ink">{c.label}</p>
            <p className="font-display text-2xl font-bold mt-0.5 truncate">{c.item.team.name}</p>
            <p className="text-xs font-mono-num text-accent font-semibold">{c.score}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold">All Six Teams Breakdown</h2>
          <div className="h-[300px]">
            <Bar
              data={barData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { stacked: true, ticks: { color: textColor }, grid: { color: gridColor } },
                  y: { stacked: true, max: 100, ticks: { color: textColor }, grid: { color: gridColor } },
                },
                plugins: { legend: { labels: { color: textColor } } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">Head-to-Head</h2>
            <div className="flex gap-1.5">
              <select value={pickA.team.teamId} onChange={(e) => setTeamAId(e.target.value)} className="px-2 py-1 rounded-lg bg-elevated border border-hairline text-xs">
                {ratings.map((r) => <option key={r.team.teamId} value={r.team.teamId}>{r.team.shortCode}</option>)}
              </select>
              <span className="text-xs text-muted-ink self-center">vs</span>
              <select value={pickB.team.teamId} onChange={(e) => setTeamBId(e.target.value)} className="px-2 py-1 rounded-lg bg-elevated border border-hairline text-xs">
                {ratings.map((r) => <option key={r.team.teamId} value={r.team.teamId}>{r.team.shortCode}</option>)}
              </select>
            </div>
          </div>
          <div className="h-[290px]">
            <Radar
              data={radarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  r: {
                    suggestedMin: 0,
                    suggestedMax: 30,
                    grid: { color: gridColor },
                    angleLines: { color: gridColor },
                    pointLabels: { color: textColor, font: { size: 11 } },
                    ticks: { display: false },
                  },
                },
                plugins: { legend: { labels: { color: textColor } } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Transparent Comparison Table */}
      <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto">
        <table className="w-full text-sm min-w-[680px]">
          <thead className="bg-elevated text-xs text-muted-ink">
            <tr>
              <th className="text-left p-3.5">Team</th>
              <th className="text-right p-3.5">Bat /30</th>
              <th className="text-right p-3.5">Bowl /30</th>
              <th className="text-right p-3.5">AR /20</th>
              <th className="text-right p-3.5">WK /10</th>
              <th className="text-right p-3.5">Bal /10</th>
              <th className="text-right p-3.5">Total /100</th>
              <th className="text-right p-3.5">Purse Left</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline font-mono-num">
            {ratings.map(({ team, rating }) => (
              <tr key={team.teamId} className="hover:bg-elevated/40">
                <td className="p-3.5 font-sans">
                  <p className="font-semibold">{team.name}</p>
                  <p className="text-xs text-muted-ink">{rating.reasons[0]}</p>
                </td>
                <td className="p-3.5 text-right">{rating.battingScore}</td>
                <td className="p-3.5 text-right">{rating.bowlingScore}</td>
                <td className="p-3.5 text-right">{rating.allRounderScore}</td>
                <td className="p-3.5 text-right">{rating.wicketkeeperScore}</td>
                <td className="p-3.5 text-right">{rating.balanceScore}</td>
                <td className="p-3.5 text-right font-bold text-accent">{rating.overallScore}</td>
                <td className="p-3.5 text-right">{formatBudgetCompact(team.budgetRemainingLakhs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
