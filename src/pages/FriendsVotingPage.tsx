import React, { useMemo } from 'react';
import { Vote, Lock, Unlock, CheckCircle2, Trophy } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { castVote, updateRoomFields } from '../services/firestoreService';
import { calculateTeamRating } from '../utils/ratings';
import { friendlyFirestoreMessage } from '../firebase';

export const FriendsVotingPage: React.FC = () => {
  const { room, teams, myTeam, votes, soldPlayers, isRoomAdmin, user, navigate, showToast } = useFpl();

  const myVote = useMemo(() => votes.find((v) => v.voterUid === user?.uid) || null, [votes, user]);

  const combinedBoard = useMemo(() => {
    const voteCounts = new Map<string, number>();
    votes.forEach((v) => voteCounts.set(v.votedTeamId, (voteCounts.get(v.votedTeamId) || 0) + 1));
    const maxVotes = Math.max(1, ...Array.from(voteCounts.values()));

    return teams
      .map((t) => {
        const auto = calculateTeamRating(
          t,
          soldPlayers.filter((p) => p.teamId === t.teamId),
          room?.minSquadSize || 11,
          room?.maxOverseas || 4
        ).overallScore;
        const count = voteCounts.get(t.teamId) || 0;
        const votePctScore = (count / maxVotes) * 100;
        const combined = Number((auto * 0.7 + votePctScore * 0.3).toFixed(1));
        return { team: t, auto, count, votePctScore: Number(votePctScore.toFixed(1)), combined };
      })
      .sort((a, b) => b.combined - a.combined);
  }, [teams, votes, soldPlayers, room]);

  if (!room) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Vote className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Friends Voting</h1>
        <p className="text-sm text-muted-ink">Join an auction room to vote for the strongest franchise (no self-voting).</p>
        <button onClick={() => navigate('login')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Join Room
        </button>
      </div>
    );
  }

  const handleVote = async (targetTeamId: string) => {
    if (!myTeam) {
      showToast('Register your team in this room to vote.', 'error');
      return;
    }
    try {
      await castVote(room.code, myTeam.teamId, targetTeamId);
      showToast('Your vote has been recorded!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const toggleVoting = async (open: boolean) => {
    try {
      await updateRoomFields(room.code, {
        votingOpen: open,
        votingClosed: !open,
        status: open ? 'voting' : 'completed',
      });
      showToast(open ? 'Voting is now open to all owners!' : 'Voting closed — results revealed!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const showResults = Boolean(room.votingClosed || isRoomAdmin);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-ink">1 Vote Per Owner · No Self-Voting · Combined Score = 70% Auto Rating + 30% Votes</p>
          <h1 className="font-display text-4xl font-bold">Friends Voting</h1>
        </div>

        {isRoomAdmin && (
          <div className="flex gap-2">
            {!room.votingOpen ? (
              <button onClick={() => void toggleVoting(true)} className="min-h-[42px] px-4 rounded-xl bg-accent font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
                <Unlock className="w-3.5 h-3.5" /> Open Voting
              </button>
            ) : (
              <button onClick={() => void toggleVoting(false)} className="min-h-[42px] px-4 rounded-xl bg-rose-600 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
                <Lock className="w-3.5 h-3.5" /> Close & Reveal Results
              </button>
            )}
          </div>
        )}
      </div>

      {/* Voting Ballot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => {
          const isSelf = myTeam?.teamId === t.teamId;
          const votedThis = myVote?.votedTeamId === t.teamId;
          return (
            <div key={t.teamId} className={`bg-surface border rounded-2xl p-5 space-y-4 ${votedThis ? 'border-accent' : 'border-hairline'}`}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold text-white" style={{ backgroundColor: t.primaryColor }}>
                  {t.shortCode}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-2xl font-bold truncate">{t.name}</p>
                  <p className="text-xs text-muted-ink truncate">{t.ownerName}</p>
                </div>
              </div>

              <button
                disabled={isSelf || Boolean(myVote) || !room.votingOpen || Boolean(room.votingClosed)}
                onClick={() => void handleVote(t.teamId)}
                className={`w-full min-h-[44px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 ${
                  votedThis ? 'bg-emerald-600 text-white' : 'bg-accent'
                }`}
              >
                {votedThis ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Voted
                  </>
                ) : isSelf ? (
                  'Your Team (Cannot Self-Vote)'
                ) : !room.votingOpen ? (
                  'Voting Closed'
                ) : (
                  'Vote Strongest Team'
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Combined Results */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-accent" />
            Championship Standings (70% / 30%)
          </h2>
          <span className="text-xs text-muted-ink">{votes.length} Total Votes</span>
        </div>

        {!showResults ? (
          <p className="text-sm text-muted-ink py-6 text-center">
            Results remain hidden until the Admin closes voting so every owner votes independently.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[540px]">
              <thead className="bg-elevated text-xs text-muted-ink">
                <tr>
                  <th className="text-left p-3">Rank</th>
                  <th className="text-left p-3">Franchise</th>
                  <th className="text-right p-3">Auto (70%)</th>
                  <th className="text-right p-3">Votes</th>
                  <th className="text-right p-3">Vote Score (30%)</th>
                  <th className="text-right p-3">Combined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-mono-num">
                {combinedBoard.map((row, i) => (
                  <tr key={row.team.teamId}>
                    <td className="p-3 font-bold">#{i + 1}</td>
                    <td className="p-3 font-sans font-semibold">{row.team.name}</td>
                    <td className="p-3 text-right">{row.auto}</td>
                    <td className="p-3 text-right">{row.count}</td>
                    <td className="p-3 text-right">{row.votePctScore}</td>
                    <td className="p-3 text-right font-bold text-accent">{row.combined}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
