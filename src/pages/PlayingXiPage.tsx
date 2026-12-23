import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, ArrowUp, ArrowDown, ShieldAlert, Save, CheckCircle2, Sparkles } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { updateTeamFields } from '../services/firestoreService';
import { friendlyFirestoreMessage } from '../firebase';

export const PlayingXiPage: React.FC = () => {
  const { room, myTeam, soldPlayers, navigate, showToast } = useFpl();
  const squad = useMemo(
    () => (myTeam ? soldPlayers.filter((p) => p.teamId === myTeam.teamId) : []),
    [soldPlayers, myTeam]
  );

  const [xiIds, setXiIds] = useState<string[]>([]);
  const [captainId, setCaptainId] = useState('');
  const [viceCaptainId, setViceCaptainId] = useState('');
  const [wkId, setWkId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!myTeam) return;
    setXiIds(myTeam.playingXiIds || []);
    setCaptainId(myTeam.captainId || '');
    setViceCaptainId(myTeam.viceCaptainId || '');
    setWkId(myTeam.wicketkeeperId || '');
  }, [myTeam?.teamId]);

  if (!room || !myTeam) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <ClipboardList className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Playing XI Builder</h1>
        <p className="text-sm text-muted-ink">Register a team and buy players to select your starting XI.</p>
        <button onClick={() => navigate('my-team')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Go to My Team
        </button>
      </div>
    );
  }

  const togglePlayer = (id: string) => {
    if (xiIds.includes(id)) {
      setXiIds(xiIds.filter((x) => x !== id));
      if (captainId === id) setCaptainId('');
      if (viceCaptainId === id) setViceCaptainId('');
      if (wkId === id) setWkId('');
    } else {
      if (xiIds.length >= 11) {
        showToast('Maximum 11 players in the Playing XI.', 'info');
        return;
      }
      setXiIds([...xiIds, id]);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...xiIds];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setXiIds(next);
  };

  const xiPlayers = xiIds.map((id) => squad.find((p) => p.playerId === id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const osInXi = xiPlayers.filter((p) => p.isOverseas).length;
  const wkInXi = xiPlayers.filter((p) => p.role === 'Wicketkeeper').length;
  const bowlOpts = xiPlayers.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder').length;

  const warnings: string[] = [];
  if (xiPlayers.length !== 11) warnings.push(`Select ${11 - xiPlayers.length} more player(s) to reach 11.`);
  if (osInXi > room.maxOverseas) warnings.push(`Too many overseas players in XI (${osInXi}/${room.maxOverseas}).`);
  if (wkInXi < 1) warnings.push('Include at least 1 Wicketkeeper.');
  if (bowlOpts < 5) warnings.push(`Only ${bowlOpts} bowling options (5+ recommended).`);
  if (!captainId) warnings.push('Assign a Captain (C).');

  const handleSave = async () => {
    setBusy(true);
    try {
      await updateTeamFields(room.code, myTeam.teamId, {
        playingXiIds: xiIds.slice(0, 11),
        captainId,
        viceCaptainId,
        wicketkeeperId: wkId,
      });
      showToast('Playing XI saved!', 'success');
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
          <p className="text-xs text-muted-ink">{myTeam.name} · Opening pair = Positions #1 & #2</p>
          <h1 className="font-display text-4xl font-bold">Playing XI Builder</h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('ai-assistant')}
            className="min-h-[42px] px-4 rounded-xl border border-hairline hover:bg-elevated text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            AI Suggest XI
          </button>
          <button
            disabled={busy}
            onClick={() => void handleSave()}
            className="min-h-[42px] px-5 rounded-xl bg-accent font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {busy ? 'Saving...' : 'Save Playing XI'}
          </button>
        </div>
      </div>

      {/* Balance Check */}
      {warnings.length > 0 ? (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-xs space-y-1">
          <p className="font-semibold flex items-center gap-1.5 text-amber-400">
            <ShieldAlert className="w-4 h-4" />
            Formation Notes ({xiPlayers.length}/11 · OS {osInXi}/{room.maxOverseas} · Bowling {bowlOpts})
          </p>
          <p className="text-muted-ink">{warnings.join(' · ')}</p>
        </div>
      ) : (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-xs flex items-center gap-2 text-emerald-400 font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          Balanced Playing XI ready for simulated matches!
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Squad Pool */}
        <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold">Squad Pool ({squad.length})</h2>
          {squad.length === 0 ? (
            <p className="text-sm text-muted-ink py-6 text-center">No players purchased yet.</p>
          ) : (
            <div className="space-y-2">
              {squad.map((p) => {
                const picked = xiIds.includes(p.playerId);
                return (
                  <button
                    key={p.playerId}
                    onClick={() => togglePlayer(p.playerId)}
                    className={`w-full text-left p-3 rounded-xl border flex items-center justify-between text-sm cursor-pointer ${
                      picked ? 'bg-accent/15 border-accent' : 'bg-elevated border-transparent hover:border-hairline'
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{p.playerName}</p>
                      <p className="text-xs text-muted-ink">{p.role} · {p.isOverseas ? 'OS' : 'IND'} · OVR {p.ratingOverall}</p>
                    </div>
                    <span className="text-xs font-semibold">{picked ? 'Selected' : '+ Add'}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Batting Order */}
        <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold">Batting Order ({xiPlayers.length}/11)</h2>
          {xiPlayers.length === 0 ? (
            <p className="text-sm text-muted-ink py-6 text-center">Tap players from your squad to build the batting order.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {xiPlayers.map((p, idx) => (
                <div key={p.playerId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num text-xs text-muted-ink w-5">#{idx + 1}</span>
                    <div>
                      <p className="font-semibold">
                        {p.playerName}
                        {idx < 2 && <span className="text-[11px] text-accent ml-2">Opener</span>}
                      </p>
                      <p className="text-xs text-muted-ink">{p.role} · {p.isOverseas ? 'Overseas' : 'Indian'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCaptainId(p.playerId)}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        captainId === p.playerId ? 'bg-accent' : 'bg-elevated text-muted-ink'
                      }`}
                    >
                      C
                    </button>
                    <button
                      onClick={() => setViceCaptainId(p.playerId)}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        viceCaptainId === p.playerId ? 'bg-accent' : 'bg-elevated text-muted-ink'
                      }`}
                    >
                      VC
                    </button>
                    <button
                      onClick={() => setWkId(p.playerId)}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        wkId === p.playerId ? 'bg-accent' : 'bg-elevated text-muted-ink'
                      }`}
                    >
                      WK
                    </button>
                    <button onClick={() => move(idx, -1)} className="p-1.5 rounded bg-elevated hover:bg-hairline cursor-pointer" aria-label="Move up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => move(idx, 1)} className="p-1.5 rounded bg-elevated hover:bg-hairline cursor-pointer" aria-label="Move down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
