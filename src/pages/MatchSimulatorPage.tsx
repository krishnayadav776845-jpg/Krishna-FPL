import React, { useMemo, useState } from 'react';
import { Swords, Calendar, Table2, Play } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { generateRoundRobinFixtures, saveMatchResult } from '../services/firestoreService';
import { simulateT20Match } from '../utils/simulator';
import type { MatchDoc } from '../types';
import { friendlyFirestoreMessage } from '../firebase';

export const MatchSimulatorPage: React.FC<{ initialTab?: 'sim' | 'fixtures' | 'table' }> = ({ initialTab = 'sim' }) => {
  const { room, teams, soldPlayers, matches, isRoomAdmin, user, navigate, showToast } = useFpl();
  const [tab, setTab] = useState<'sim' | 'fixtures' | 'table'>(initialTab);
  const [homeId, setHomeId] = useState('');
  const [awayId, setAwayId] = useState('');
  const [previewMatch, setPreviewMatch] = useState<MatchDoc | null>(null);
  const [busy, setBusy] = useState(false);

  const pointsTable = useMemo(() => {
    const stats = new Map<
      string,
      { teamId: string; name: string; played: number; won: number; lost: number; points: number; runsFor: number; runsAgainst: number; oversFor: number; oversAgainst: number }
    >();
    teams.forEach((t) =>
      stats.set(t.teamId, { teamId: t.teamId, name: t.name, played: 0, won: 0, lost: 0, points: 0, runsFor: 0, runsAgainst: 0, oversFor: 0, oversAgainst: 0 })
    );

    matches
      .filter((m) => m.status === 'completed')
      .forEach((m) => {
        const h = stats.get(m.homeTeamId);
        const a = stats.get(m.awayTeamId);
        if (!h || !a) return;
        h.played++;
        a.played++;
        h.runsFor += m.homeRuns || 0;
        h.runsAgainst += m.awayRuns || 0;
        h.oversFor += m.homeOvers || 20;
        h.oversAgainst += m.awayOvers || 20;
        a.runsFor += m.awayRuns || 0;
        a.runsAgainst += m.homeRuns || 0;
        a.oversFor += m.awayOvers || 20;
        a.oversAgainst += m.homeOvers || 20;
        if (m.winnerTeamId === m.homeTeamId) {
          h.won++;
          h.points += 2;
          a.lost++;
        } else {
          a.won++;
          a.points += 2;
          h.lost++;
        }
      });

    return Array.from(stats.values())
      .map((s) => {
        const nrr =
          s.oversFor > 0 && s.oversAgainst > 0
            ? s.runsFor / s.oversFor - s.runsAgainst / s.oversAgainst
            : 0;
        return { ...s, nrr: Number(nrr.toFixed(3)) };
      })
      .sort((a, b) => b.points - a.points || b.nrr - a.nrr);
  }, [teams, matches]);

  if (!room || teams.length < 2) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Swords className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Match Simulator</h1>
        <p className="text-sm text-muted-ink">At least 2 registered teams in a room are required to simulate virtual T20 matches.</p>
        <button onClick={() => navigate('waiting-room')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Open Waiting Room
        </button>
      </div>
    );
  }

  const runQuickSim = () => {
    const h = teams.find((t) => t.teamId === homeId) || teams[0];
    const a = teams.find((t) => t.teamId === awayId && t.teamId !== h.teamId) || teams.find((t) => t.teamId !== h.teamId)!;
    const res = simulateT20Match(
      h,
      soldPlayers.filter((p) => p.teamId === h.teamId),
      a,
      soldPlayers.filter((p) => p.teamId === a.teamId)
    );
    setPreviewMatch({
      id: 'quick',
      matchNumber: 0,
      stage: 'League',
      homeTeamId: h.teamId,
      homeTeamName: h.name,
      awayTeamId: a.teamId,
      awayTeamName: a.name,
      status: 'completed',
      createdBy: user?.uid || 'local',
      ...res,
    });
  };

  const handleGenerateFixtures = async () => {
    setBusy(true);
    try {
      await generateRoundRobinFixtures(room.code, teams);
      showToast('Round-robin fixtures generated!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSimFixture = async (m: MatchDoc) => {
    const h = teams.find((t) => t.teamId === m.homeTeamId);
    const a = teams.find((t) => t.teamId === m.awayTeamId);
    if (!h || !a) return;
    setBusy(true);
    try {
      const res = simulateT20Match(
        h,
        soldPlayers.filter((p) => p.teamId === h.teamId),
        a,
        soldPlayers.filter((p) => p.teamId === a.teamId)
      );
      const updated: MatchDoc = { ...m, status: 'completed', ...res };
      await saveMatchResult(room.code, updated);
      setPreviewMatch(updated);
      showToast(`Simulated: ${res.resultSummary}`, 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-ink">Simulated Matches Only — Not Real Cricket Results</p>
          <h1 className="font-display text-4xl font-bold">Tournament & Match Simulator</h1>
        </div>
        <div className="flex gap-1 bg-elevated p-1 rounded-xl">
          {[
            { id: 'sim', label: 'Simulator', icon: Swords },
            { id: 'fixtures', label: 'Fixtures', icon: Calendar },
            { id: 'table', label: 'Points Table', icon: Table2 },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tab === t.id ? 'bg-surface text-main shadow-sm' : 'text-muted-ink'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'sim' && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select value={homeId || teams[0].teamId} onChange={(e) => setHomeId(e.target.value)} className="min-h-[44px] px-3 rounded-xl bg-elevated border border-hairline text-sm">
              {teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}
            </select>
            <select value={awayId || teams[1].teamId} onChange={(e) => setAwayId(e.target.value)} className="min-h-[44px] px-3 rounded-xl bg-elevated border border-hairline text-sm">
              {teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}
            </select>
            <button onClick={runQuickSim} className="min-h-[44px] px-5 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer">
              <Play className="w-4 h-4" />
              Simulate T20 Match
            </button>
          </div>
        </div>
      )}

      {tab === 'fixtures' && (
        <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">League Schedule ({matches.length} Matches)</h2>
            {isRoomAdmin && (
              <button disabled={busy} onClick={() => void handleGenerateFixtures()} className="min-h-[40px] px-4 rounded-xl bg-accent text-xs font-semibold cursor-pointer">
                Generate Round-Robin Fixtures
              </button>
            )}
          </div>
          {matches.length === 0 ? (
            <p className="text-sm text-muted-ink py-8 text-center">No fixtures generated yet.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {matches.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold">Match {m.matchNumber}: {m.homeTeamName} vs {m.awayTeamName}</p>
                    <p className="text-xs text-muted-ink font-mono-num">
                      {m.status === 'completed'
                        ? `${m.homeRuns}/${m.homeWickets} vs ${m.awayRuns}/${m.awayWickets} · ${m.resultSummary}`
                        : 'Scheduled (Simulated)'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {m.status === 'completed' ? (
                      <button onClick={() => setPreviewMatch(m)} className="px-3.5 py-1.5 rounded-lg border border-hairline text-xs font-medium cursor-pointer">
                        View Scorecard
                      </button>
                    ) : isRoomAdmin ? (
                      <button disabled={busy} onClick={() => void handleSimFixture(m)} className="px-3.5 py-1.5 rounded-lg bg-accent text-xs font-semibold cursor-pointer">
                        Simulate
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'table' && (
        <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto">
          <table className="w-full text-sm min-w-[540px]">
            <thead className="bg-elevated text-xs text-muted-ink">
              <tr>
                <th className="text-left p-3.5">Pos</th>
                <th className="text-left p-3.5">Team</th>
                <th className="text-right p-3.5">P</th>
                <th className="text-right p-3.5">W</th>
                <th className="text-right p-3.5">L</th>
                <th className="text-right p-3.5">NRR</th>
                <th className="text-right p-3.5">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono-num">
              {pointsTable.map((row, idx) => (
                <tr key={row.teamId}>
                  <td className="p-3.5 font-bold">#{idx + 1}</td>
                  <td className="p-3.5 font-sans font-semibold">{row.name}</td>
                  <td className="p-3.5 text-right">{row.played}</td>
                  <td className="p-3.5 text-right">{row.won}</td>
                  <td className="p-3.5 text-right">{row.lost}</td>
                  <td className="p-3.5 text-right">{row.nrr >= 0 ? `+${row.nrr}` : row.nrr}</td>
                  <td className="p-3.5 text-right font-bold text-accent">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Scorecard & Commentary Output */}
      {previewMatch && (
        <section className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
          <div className="border-b border-hairline pb-4">
            <p className="text-xs text-accent font-semibold">Simulated Scorecard · Player of the Match: {previewMatch.potmName}</p>
            <h2 className="font-display text-3xl font-bold mt-1">{previewMatch.resultSummary}</h2>
            <p className="text-xs text-muted-ink mt-1">{previewMatch.tossSummary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-display text-xl font-bold mb-2">
                {previewMatch.homeTeamName}: {previewMatch.homeRuns}/{previewMatch.homeWickets} ({previewMatch.homeOvers} ov)
              </h3>
              <div className="divide-y divide-hairline text-xs font-mono-num">
                {(previewMatch.homeBatting || []).slice(0, 7).map((b) => (
                  <div key={b.name} className="py-1.5 flex justify-between">
                    <span className="font-sans">{b.name} <span className="text-muted-ink">({b.outText})</span></span>
                    <span><strong>{b.runs}</strong> ({b.balls})</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-display text-xl font-bold mb-2">
                {previewMatch.awayTeamName}: {previewMatch.awayRuns}/{previewMatch.awayWickets} ({previewMatch.awayOvers} ov)
              </h3>
              <div className="divide-y divide-hairline text-xs font-mono-num">
                {(previewMatch.awayBatting || []).slice(0, 7).map((b) => (
                  <div key={b.name} className="py-1.5 flex justify-between">
                    <span className="font-sans">{b.name} <span className="text-muted-ink">({b.outText})</span></span>
                    <span><strong>{b.runs}</strong> ({b.balls})</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-elevated rounded-xl p-4 space-y-1.5">
            <h4 className="font-semibold text-xs text-muted-ink">Key Over Commentary (Simulated)</h4>
            {(previewMatch.commentary || []).map((line, i) => (
              <p key={i} className="text-xs font-mono-num">{line}</p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
