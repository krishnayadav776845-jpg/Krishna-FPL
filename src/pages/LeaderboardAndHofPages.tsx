import React, { useMemo } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Award, Sparkles } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { calculateTeamRating } from '../utils/ratings';
import { archiveChampionToHallOfFame, updateRoomFields } from '../services/firestoreService';
import { GENERATED_ASSETS } from '../types';
import { formatBudgetCompact } from '../utils/format';
import { friendlyFirestoreMessage } from '../firebase';

export const LeaderboardPage: React.FC = () => {
  const { room, teams, soldPlayers, votes, isRoomAdmin, showToast } = useFpl();

  const board = useMemo(() => {
    const vMap = new Map<string, number>();
    votes.forEach((v) => vMap.set(v.votedTeamId, (vMap.get(v.votedTeamId) || 0) + 1));
    const maxV = Math.max(1, ...Array.from(vMap.values()));

    return teams
      .map((t) => {
        const squad = soldPlayers.filter((p) => p.teamId === t.teamId);
        const auto = calculateTeamRating(t, squad, room?.minSquadSize || 11, room?.maxOverseas || 4).overallScore;
        const vCount = vMap.get(t.teamId) || 0;
        const vScore = Number(((vCount / maxV) * 100).toFixed(1));
        const combined = Number((auto * 0.7 + vScore * 0.3).toFixed(1));
        const topPlayer = [...squad].sort((a, b) => b.priceLakhs - a.priceLakhs)[0]?.playerName || '';
        return { team: t, auto, vCount, vScore, combined, topPlayer };
      })
      .sort((a, b) => b.combined - a.combined);
  }, [teams, soldPlayers, votes, room]);

  const champion = board[0];

  const handleCrownChampion = async () => {
    if (!room || !champion) return;
    try {
      await updateRoomFields(room.code, {
        status: 'completed',
        championTeamId: champion.team.teamId,
        championName: champion.team.name,
      });
      await archiveChampionToHallOfFame({
        season: room.name,
        roomCode: room.code,
        championTeamName: champion.team.name,
        ownerName: champion.team.ownerName,
        combinedScore: champion.combined,
        budgetSpentLakhs: champion.team.budgetSpentLakhs,
        highlightPlayer: champion.topPlayer,
      });
      void confetti({ particleCount: 160, spread: 90, origin: { y: 0.45 } });
      showToast(`${champion.team.name} crowned FPL Champion and added to Hall of Fame!`, 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-ink">Combined Rankings · 70% Automatic Rating + 30% Friends Voting</p>
          <h1 className="font-display text-4xl font-bold">Leaderboard</h1>
        </div>
        {isRoomAdmin && champion && (
          <button
            onClick={() => void handleCrownChampion()}
            className="min-h-[44px] px-5 rounded-xl bg-accent font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            Declare Champion & Archive
          </button>
        )}
      </div>

      {champion && (
        <div className="relative rounded-3xl overflow-hidden border border-accent/40 bg-surface p-6 md:p-8 flex flex-col md:flex-row items-center gap-6">
          <img
            src={GENERATED_ASSETS.trophyPoster}
            alt="Champion Trophy"
            className="w-28 h-36 rounded-2xl object-cover border border-amber-400/40 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="text-center md:text-left space-y-2 flex-1">
            <p className="text-xs font-semibold text-accent flex items-center justify-center md:justify-start gap-1.5">
              <Sparkles className="w-4 h-4" />
              {room?.championTeamId ? 'Official FPL Champion' : 'Current Leader'}
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-bold">{champion.team.name}</h2>
            <p className="text-sm text-muted-ink">
              Owner: {champion.team.ownerName} · Auto {champion.auto}/100 · Votes {champion.vCount} · Combined <strong className="text-accent font-mono-num">{champion.combined}</strong>
            </p>
          </div>
          <button
            onClick={() => void confetti({ particleCount: 120, spread: 80 })}
            className="min-h-[42px] px-4 rounded-xl border border-hairline hover:bg-elevated text-xs font-semibold cursor-pointer"
          >
            Celebrate
          </button>
        </div>
      )}

      <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead className="bg-elevated text-xs text-muted-ink">
            <tr>
              <th className="text-left p-3.5">Rank</th>
              <th className="text-left p-3.5">Franchise</th>
              <th className="text-right p-3.5">Auto Rating</th>
              <th className="text-right p-3.5">Votes</th>
              <th className="text-right p-3.5">Spent</th>
              <th className="text-right p-3.5">Combined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline font-mono-num">
            {board.map((row, idx) => (
              <tr key={row.team.teamId}>
                <td className="p-3.5 font-bold">#{idx + 1}</td>
                <td className="p-3.5 font-sans">
                  <p className="font-semibold">{row.team.name}</p>
                  <p className="text-xs text-muted-ink">{row.team.ownerName}</p>
                </td>
                <td className="p-3.5 text-right">{row.auto}</td>
                <td className="p-3.5 text-right">{row.vCount}</td>
                <td className="p-3.5 text-right">{formatBudgetCompact(row.team.budgetSpentLakhs)}</td>
                <td className="p-3.5 text-right font-bold text-accent">{row.combined}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const HallOfFamePage: React.FC = () => {
  const { hallOfFame } = useFpl();
  return (
    <div className="space-y-6 pb-8">
      <div>
        <p className="text-xs text-muted-ink">Previous Champions & Season Records</p>
        <h1 className="font-display text-4xl font-bold flex items-center gap-2">
          <Award className="w-8 h-8 text-accent" />
          Hall of Fame
        </h1>
      </div>

      {hallOfFame.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-2xl p-10 text-center space-y-2">
          <Trophy className="w-10 h-10 text-accent mx-auto" />
          <p className="font-display text-2xl font-bold">First Champion Awaits</p>
          <p className="text-sm text-muted-ink">Finish your auction and voting, then click "Declare Champion & Archive" on the Leaderboard.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {hallOfFame.map((e) => (
            <div key={e.id} className="bg-surface border border-hairline rounded-2xl p-5 space-y-2">
              <p className="text-xs text-accent font-semibold">{e.season} · {e.roomCode}</p>
              <h2 className="font-display text-3xl font-bold">{e.championTeamName}</h2>
              <p className="text-xs text-muted-ink">Owner: {e.ownerName}</p>
              <p className="text-xs font-mono-num">
                Score <strong>{e.combinedScore}</strong> · Spent {formatBudgetCompact(e.budgetSpentLakhs)}
              </p>
              {e.highlightPlayer && <p className="text-xs text-muted-ink">Star Buy: {e.highlightPlayer}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
