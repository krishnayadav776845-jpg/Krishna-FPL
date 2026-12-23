import React, { useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download, ArrowLeftRight, Users, Printer, Check, X } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { proposeTrade, respondToTrade } from '../services/firestoreService';
import { formatBudgetCompact, formatLakhs } from '../utils/format';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { friendlyFirestoreMessage } from '../firebase';

export const MyTeamPage: React.FC = () => {
  const { room, teams, myTeam, soldPlayers, trades, isRoomAdmin, navigate, showToast } = useFpl();
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [targetTeamId, setTargetTeamId] = useState('');
  const [offeredId, setOfferedId] = useState('');
  const [requestedId, setRequestedId] = useState('');
  const [cashAdj, setCashAdj] = useState(0);

  const squad = useMemo(
    () => (myTeam ? soldPlayers.filter((p) => p.teamId === myTeam.teamId) : []),
    [soldPlayers, myTeam]
  );

  const filteredSquad = useMemo(
    () => squad.filter((p) => (roleFilter === 'ALL' ? true : p.role === roleFilter)),
    [squad, roleFilter]
  );

  const otherTeams = teams.filter((t) => t.teamId !== myTeam?.teamId);
  const targetSquad = soldPlayers.filter((p) => p.teamId === targetTeamId);

  if (!room || !myTeam) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Users className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">No Franchise Registered</h1>
        <p className="text-sm text-muted-ink">Join an auction room and register your team to manage your squad and purse.</p>
        <button onClick={() => navigate(room ? 'register-team' : 'login')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          {room ? 'Register My Team' : 'Join Room'}
        </button>
      </div>
    );
  }

  const handleDownloadPdf = () => {
    const docPdf = new jsPDF();
    docPdf.setFontSize(18);
    docPdf.text(`FPL Squad Sheet — ${myTeam.name}`, 14, 18);
    docPdf.setFontSize(10);
    docPdf.text(
      `Room: ${room.code}  |  Owner: ${myTeam.ownerName}  |  Spent: ${formatBudgetCompact(myTeam.budgetSpentLakhs)}  |  Remaining: ${formatBudgetCompact(myTeam.budgetRemainingLakhs)}`,
      14,
      26
    );
    autoTable(docPdf, {
      startY: 34,
      head: [['Player', 'Role', 'Origin', 'OVR', 'Price']],
      body: squad.map((p) => [
        p.playerName,
        p.role,
        p.isOverseas ? 'Overseas' : 'Indian',
        String(p.ratingOverall),
        formatLakhs(p.priceLakhs),
      ]),
    });
    docPdf.save(`${myTeam.shortCode}_squad.pdf`);
    showToast('Downloaded squad PDF.', 'success');
  };

  const handleExportJson = () => {
    const payload = { team: myTeam, squad };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${myTeam.shortCode}_team_data.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const toTeam = otherTeams.find((t) => t.teamId === targetTeamId);
    const offered = squad.find((p) => p.playerId === offeredId);
    const requested = targetSquad.find((p) => p.playerId === requestedId);
    if (!toTeam || !offered || !requested) {
      showToast('Select both players to propose a trade.', 'error');
      return;
    }
    try {
      await proposeTrade(room.code, myTeam, toTeam, offered, requested, cashAdj);
      setOfferedId('');
      setRequestedId('');
      setCashAdj(0);
      showToast('Trade proposal sent!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const myTrades = trades.filter((t) => t.fromTeamId === myTeam.teamId || t.toTeamId === myTeam.teamId || isRoomAdmin);

  return (
    <div className="space-y-6 pb-8">
      {/* Franchise Banner */}
      <div
        className="rounded-3xl p-6 md:p-8 text-white border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-6"
        style={{ background: `linear-gradient(135deg, ${myTeam.secondaryColor}, ${myTeam.primaryColor}66)` }}
      >
        <div className="flex items-center gap-4">
          {myTeam.logoData ? (
            <img src={myTeam.logoData} alt={myTeam.name} className="w-16 h-16 rounded-2xl object-cover border border-white/25" />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-display text-2xl font-bold border border-white/25"
              style={{ backgroundColor: myTeam.primaryColor }}
            >
              {myTeam.shortCode}
            </div>
          )}
          <div>
            <p className="text-xs text-white/80">Owner: {myTeam.ownerName} · Room {room.code}</p>
            <h1 className="font-display text-4xl font-bold">{myTeam.name}</h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 no-print">
          <button onClick={handleDownloadPdf} className="min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-4 h-4" />
            PDF Squad
          </button>
          <button onClick={handleExportJson} className="min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer">
            Export JSON
          </button>
          <button onClick={() => window.print()} className="min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-4 h-4" />
            Share Card
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface border border-hairline rounded-2xl p-4">
          <p className="text-xs text-muted-ink">Remaining Purse</p>
          <p className="font-mono-num text-2xl font-bold text-accent mt-1">{formatBudgetCompact(myTeam.budgetRemainingLakhs)}</p>
        </div>
        <div className="bg-surface border border-hairline rounded-2xl p-4">
          <p className="text-xs text-muted-ink">Total Spent</p>
          <p className="font-mono-num text-2xl font-bold mt-1">{formatBudgetCompact(myTeam.budgetSpentLakhs)}</p>
        </div>
        <div className="bg-surface border border-hairline rounded-2xl p-4">
          <p className="text-xs text-muted-ink">Squad Size</p>
          <p className="font-mono-num text-2xl font-bold mt-1">{squad.length} / {room.maxSquadSize}</p>
        </div>
        <div className="bg-surface border border-hairline rounded-2xl p-4">
          <p className="text-xs text-muted-ink">Indian / Overseas</p>
          <p className="font-mono-num text-2xl font-bold mt-1">
            {squad.filter((p) => !p.isOverseas).length} / {squad.filter((p) => p.isOverseas).length}
          </p>
        </div>
      </div>

      {/* Role Filter + Squad Table */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">Purchased Squad</h2>
          <div className="flex flex-wrap gap-1 bg-elevated p-1 rounded-xl">
            {['ALL', 'Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'].map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  roleFilter === r ? 'bg-surface text-main shadow-sm' : 'text-muted-ink'
                }`}
              >
                {r === 'ALL' ? 'All' : r}
              </button>
            ))}
          </div>
        </div>

        {filteredSquad.length === 0 ? (
          <p className="text-sm text-muted-ink py-8 text-center">No players in this view yet. Win bids on the Live Auction stage!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSquad.map((p) => (
              <div key={p.playerId} className="bg-elevated rounded-xl p-3.5 flex items-center gap-3">
                <PlayerAvatar name={p.playerName} photoUrl={p.photoUrl} role={p.role} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate">{p.playerName}</p>
                  <p className="text-xs text-muted-ink">{p.role} · {p.isOverseas ? 'Overseas' : 'Indian'}</p>
                  <p className="text-xs font-mono-num font-bold text-accent mt-0.5">
                    {formatLakhs(p.priceLakhs)} · OVR {p.ratingOverall}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Player Trading Centre */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 space-y-4 no-print">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-5 h-5 text-accent" />
          <h2 className="font-display text-2xl font-bold">Player Trading Centre</h2>
        </div>

        <form onSubmit={(e) => void handleSendTrade(e)} className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <select value={targetTeamId} onChange={(e) => setTargetTeamId(e.target.value)} className="min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline text-xs">
            <option value="">Target Franchise</option>
            {otherTeams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}
          </select>
          <select value={offeredId} onChange={(e) => setOfferedId(e.target.value)} className="min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline text-xs">
            <option value="">Offer My Player</option>
            {squad.map((p) => <option key={p.playerId} value={p.playerId}>{p.playerName}</option>)}
          </select>
          <select value={requestedId} onChange={(e) => setRequestedId(e.target.value)} className="min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline text-xs">
            <option value="">Request Their Player</option>
            {targetSquad.map((p) => <option key={p.playerId} value={p.playerId}>{p.playerName}</option>)}
          </select>
          <input
            type="number"
            placeholder="Cash adj (₹ Lakhs)"
            value={cashAdj}
            onChange={(e) => setCashAdj(Number(e.target.value))}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-hairline text-xs font-mono-num"
          />
          <button type="submit" className="min-h-[42px] px-4 rounded-xl bg-accent font-semibold text-xs cursor-pointer">
            Propose Trade
          </button>
        </form>

        {myTrades.length > 0 && (
          <div className="divide-y divide-hairline pt-2">
            {myTrades.map((t) => (
              <div key={t.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  <strong>{t.fromTeamName}</strong> ({t.offeredPlayerName}) ↔ <strong>{t.toTeamName}</strong> ({t.requestedPlayerName})
                  {t.cashAdjustmentLakhs !== 0 ? ` · Cash ${formatLakhs(Math.abs(t.cashAdjustmentLakhs))}` : ''}
                  <span className="ml-2 uppercase font-semibold text-muted-ink">[{t.status}]</span>
                </span>
                {t.status === 'pending' && (
                  <div className="flex gap-1.5">
                    {(t.toTeamId === myTeam.teamId || isRoomAdmin) && (
                      <>
                        <button
                          onClick={() => void respondToTrade(room.code, t, 'accepted', isRoomAdmin)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Accept
                        </button>
                        <button
                          onClick={() => void respondToTrade(room.code, t, 'rejected', isRoomAdmin)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
