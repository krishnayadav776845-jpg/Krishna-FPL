import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Gavel, Pause, Play, Volume2, VolumeX, RotateCcw, CheckCircle2, XCircle, Send } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useFpl } from '../context/FplContext';
import {
  markCurrentPlayerUnsold,
  placeLiveBid,
  putPlayerOnBlock,
  sendChatMessage,
  settleCurrentPlayerSold,
  updateRoomFields,
} from '../services/firestoreService';
import { GENERATED_ASSETS, type PlayerRecord } from '../types';
import { formatBudgetCompact, formatLakhs } from '../utils/format';
import { playBidSound, playSoldSound, playTickSound, playUnsoldSound } from '../utils/sound';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { friendlyFirestoreMessage } from '../firebase';

export const LiveAuctionPage: React.FC = () => {
  const {
    room,
    teams,
    myTeam,
    bids,
    chats,
    players,
    isRoomAdmin,
    soundEnabled,
    setSoundEnabled,
    navigate,
    showToast,
    user,
  } = useFpl();

  const [secondsLeft, setSecondsLeft] = useState(0);
  const [customBidLakhs, setCustomBidLakhs] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [selectedNextId, setSelectedNextId] = useState('');
  const prevBidCountRef = useRef<number>(0);
  const prevStatusRef = useRef<string>('');
  const lastTickRef = useRef<number>(-1);

  // Authoritative countdown computed locally from Firestore timerEndsAtMs (zero DB polling!)
  useEffect(() => {
    if (!room || room.status !== 'live' || !room.timerEndsAtMs) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil(((room.timerEndsAtMs || 0) - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff > 0 && diff <= 5 && diff !== lastTickRef.current) {
        lastTickRef.current = diff;
        playTickSound(soundEnabled);
      }
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [room?.status, room?.timerEndsAtMs, soundEnabled]);

  // Sound & confetti reactions on real-time room transitions
  useEffect(() => {
    if (!room) return;
    if ((room.bidCount || 0) > prevBidCountRef.current) {
      playBidSound(soundEnabled);
    }
    prevBidCountRef.current = room.bidCount || 0;

    if (room.status === 'sold' && prevStatusRef.current !== 'sold') {
      playSoldSound(soundEnabled);
      void confetti({ particleCount: 90, spread: 70, origin: { y: 0.55 } });
    } else if (room.status === 'unsold' && prevStatusRef.current !== 'unsold') {
      playUnsoldSound(soundEnabled);
    }
    prevStatusRef.current = room.status;
  }, [room?.bidCount, room?.status, soundEnabled]);

  const currentPlayer: PlayerRecord | null = useMemo(() => {
    if (!room?.currentPlayerId) return null;
    return players.find((p) => p.id === room.currentPlayerId) || null;
  }, [players, room?.currentPlayerId]);

  const soldSet = useMemo(() => new Set(room?.soldPlayerIds || []), [room?.soldPlayerIds]);
  const unsoldSet = useMemo(() => new Set(room?.unsoldPlayerIds || []), [room?.unsoldPlayerIds]);

  const availablePool = useMemo(
    () => players.filter((p) => !soldSet.has(p.id) && !unsoldSet.has(p.id)),
    [players, soldSet, unsoldSet]
  );

  const unsoldPool = useMemo(
    () => players.filter((p) => unsoldSet.has(p.id) && !soldSet.has(p.id)),
    [players, unsoldSet, soldSet]
  );

  if (!room) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Gavel className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">Join an Auction Room</h1>
        <p className="text-sm text-muted-ink">Connect to a private room code to view the live IPL-style bidding stage.</p>
        <div className="flex justify-center gap-3">
          <button onClick={() => navigate('login')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
            Join with Code
          </button>
          <button onClick={() => navigate('create-room')} className="min-h-[44px] px-5 py-2.5 rounded-xl border border-hairline text-sm font-medium cursor-pointer">
            Create Room
          </button>
        </div>
      </div>
    );
  }

  const nextMinBid =
    (room.currentBidLakhs || 0) === 0
      ? room.currentBasePriceLakhs || 25
      : (room.currentBidLakhs || 0) + (room.defaultIncrementLakhs || 25);

  const canBid =
    room.status === 'live' &&
    Boolean(myTeam) &&
    Boolean(room.currentPlayerId) &&
    myTeam?.teamId !== room.currentBidderTeamId &&
    (myTeam?.budgetRemainingLakhs || 0) >= nextMinBid &&
    (myTeam?.squadCount || 0) < room.maxSquadSize &&
    !(room.currentPlayerIsOverseas && (myTeam?.overseasCount || 0) >= room.maxOverseas);

  const handleBid = async (amountLakhs: number) => {
    if (!myTeam) {
      showToast('Register your franchise before bidding.', 'error');
      return;
    }
    setBusy(true);
    try {
      await placeLiveBid(room.code, myTeam.teamId, amountLakhs);
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStartNextPlayer = async (target?: PlayerRecord, isUnsoldRound = false) => {
    const pick = target || players.find((p) => p.id === selectedNextId) || availablePool[0];
    if (!pick) {
      showToast('No remaining players in this pool. Add players or start the Unsold Round.', 'info');
      return;
    }
    setBusy(true);
    try {
      await putPlayerOnBlock(room, pick, isUnsoldRound);
      setSelectedNextId('');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSold = async () => {
    if (!currentPlayer && room.currentPlayerId) {
      showToast('Player record missing from catalog.', 'error');
      return;
    }
    if (!currentPlayer) return;
    setBusy(true);
    try {
      await settleCurrentPlayerSold(room.code, currentPlayer);
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUnsold = async () => {
    if (!currentPlayer) return;
    setBusy(true);
    try {
      await markCurrentPlayerUnsold(room.code, currentPlayer);
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePauseResume = async () => {
    try {
      if (room.status === 'live') {
        await updateRoomFields(room.code, { status: 'paused', timerEndsAtMs: 0 });
      } else {
        await updateRoomFields(room.code, {
          status: 'live',
          timerEndsAtMs: Date.now() + Math.max(10, room.timerSeconds) * 1000,
        });
      }
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput('');
    try {
      await sendChatMessage(room.code, myTeam?.ownerName || user?.displayName || 'Owner', msg, myTeam);
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const currentBids = bids.filter((b) => b.playerId === room.currentPlayerId).slice(0, 8);

  return (
    <div className="space-y-6 pb-8">
      {/* Top Broadcast Stage */}
      <div className="relative rounded-3xl overflow-hidden border border-hairline">
        <img
          src={GENERATED_ASSETS.auctionStage}
          alt="Auction stage"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#060b19]/92 via-[#091228]/85 to-[#060b19]/95" />

        <div className="relative z-10 p-5 md:p-8 text-white space-y-6">
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono-num font-bold text-amber-300">{room.code}</span>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-wider font-semibold">
                {room.status === 'live' ? 'Live Bidding' : room.status.toUpperCase()}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">
                {availablePool.length} Remaining · {unsoldPool.length} Unsold
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-300" />}
              </button>
              {isRoomAdmin && (
                <button
                  onClick={() => void handlePauseResume()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {room.status === 'live' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {room.status === 'live' ? 'Pause' : 'Resume'}
                </button>
              )}
            </div>
          </div>

          {/* Center Player Showcase + Highest Bid */}
          {room.currentPlayerId ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">
              {/* SOLD / UNSOLD Stamp Overlay */}
              {(room.status === 'sold' || room.status === 'unsold') && (
                <div className="pointer-events-none fixed sm:absolute inset-0 z-20 flex items-center justify-center">
                  <div
                    className={`animate-stamp px-8 py-4 rounded-2xl border-4 font-display text-5xl sm:text-6xl font-bold tracking-widest uppercase shadow-2xl ${
                      room.status === 'sold'
                        ? 'bg-emerald-950/90 border-emerald-400 text-emerald-300'
                        : 'bg-rose-950/90 border-rose-400 text-rose-300'
                    }`}
                  >
                    {room.status === 'sold' ? 'SOLD!' : 'UNSOLD'}
                  </div>
                </div>
              )}

              <div className="lg:col-span-5 flex flex-col sm:flex-row items-center gap-5">
                <PlayerAvatar
                  name={room.currentPlayerName || 'Player'}
                  photoUrl={room.currentPlayerPhoto}
                  role={room.currentPlayerRole}
                  size="xl"
                  className="border-2 border-amber-400/50 shadow-2xl"
                />
                <div className="text-center sm:text-left space-y-2">
                  <p className="text-xs text-amber-300 font-semibold">
                    {room.currentPlayerRole} · {room.currentPlayerCountry} · {room.currentPlayerIsOverseas ? 'Overseas' : 'Indian'}
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-bold leading-none">
                    {room.currentPlayerName}
                  </h1>
                  <div className="text-sm text-slate-300 flex flex-wrap justify-center sm:justify-start gap-x-3 gap-y-1">
                    <span>Base {formatLakhs(room.currentBasePriceLakhs)}</span>
                    <span>·</span>
                    <span className="font-mono-num">Sample OVR {room.currentPlayerRating || 85}/100</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 text-center space-y-2 py-4 border-y lg:border-y-0 lg:border-x border-white/10">
                <p className="text-xs uppercase tracking-wider text-slate-300">
                  {room.currentBidLakhs ? 'Current Highest Bid' : 'Opening Base Price'}
                </p>
                <p key={room.currentBidLakhs} className="animate-bid-flash font-display text-6xl font-bold text-amber-300 font-mono-num">
                  {formatLakhs(room.currentBidLakhs || room.currentBasePriceLakhs)}
                </p>
                <p className="text-sm text-slate-200 font-medium">
                  {room.currentBidderName ? `Leading: ${room.currentBidderName}` : 'No bids yet — place opening bid!'}
                </p>
                {room.lastResultText && (
                  <p className="text-xs font-semibold text-emerald-300">{room.lastResultText}</p>
                )}
              </div>

              <div className="lg:col-span-3 flex flex-col items-center gap-3">
                <div
                  className={`w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center font-mono-num ${
                    room.status === 'live' && secondsLeft <= 5
                      ? 'border-rose-400 text-rose-300 bg-rose-950/40'
                      : 'border-amber-400/70 text-white bg-white/5'
                  }`}
                >
                  <span className="text-3xl font-bold leading-none">{secondsLeft}</span>
                  <span className="text-[10px] uppercase tracking-wider opacity-80">sec</span>
                </div>
                <p className="text-xs text-slate-300">{room.bidCount || 0} bids this lot</p>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center space-y-3">
              <Gavel className="w-12 h-12 text-amber-300 mx-auto" />
              <h1 className="font-display text-4xl font-bold">Ready for the Next Player</h1>
              <p className="text-sm text-slate-300">
                {isRoomAdmin
                  ? players.length === 0
                    ? 'Go to Player Database to load the 30 famous sample cricket players first.'
                    : 'Choose a player below to put them on the live auction block.'
                  : 'Waiting for the Auctioneer to announce the next player.'}
              </p>
              {isRoomAdmin && players.length === 0 && (
                <button
                  onClick={() => navigate('players')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer"
                >
                  Load Player Database
                </button>
              )}
            </div>
          )}

          {/* Primary Bid Controls (Thumb-Friendly) */}
          {room.currentPlayerId && room.status === 'live' && (
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  disabled={!canBid || busy}
                  onClick={() => void handleBid(nextMinBid)}
                  className="sm:col-span-2 min-h-[56px] px-6 py-3 rounded-2xl bg-accent font-display text-2xl font-bold tracking-wide glow-accent disabled:opacity-40 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  {myTeam?.teamId === room.currentBidderTeamId
                    ? 'You Lead the Bid!'
                    : `BID ${formatLakhs(nextMinBid)}`}
                </button>
                <button
                  disabled={!canBid || busy || (myTeam?.budgetRemainingLakhs || 0) < nextMinBid + 100}
                  onClick={() => void handleBid(nextMinBid + 100)}
                  className="min-h-[56px] px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 font-semibold text-sm font-mono-num disabled:opacity-40 cursor-pointer"
                >
                  Quick Jump {formatLakhs(nextMinBid + 100)}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  placeholder={`Custom bid in ₹ Lakhs (min ${nextMinBid})`}
                  value={customBidLakhs}
                  onChange={(e) => setCustomBidLakhs(e.target.value)}
                  className="flex-1 min-w-[200px] min-h-[44px] px-4 rounded-xl bg-black/40 border border-white/20 text-sm text-white font-mono-num focus:outline-none focus:border-amber-400"
                />
                <button
                  disabled={!canBid || busy || Number(customBidLakhs) < nextMinBid}
                  onClick={() => {
                    const val = Number(customBidLakhs);
                    setCustomBidLakhs('');
                    void handleBid(val);
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-semibold text-sm disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Place Custom Bid
                </button>
                {myTeam && (
                  <span className="text-xs text-slate-300 font-mono-num ml-auto">
                    My Wallet: {formatBudgetCompact(myTeam.budgetRemainingLakhs)} · {myTeam.squadCount}/{room.maxSquadSize} Players
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Admin Auctioneer Console */}
          {isRoomAdmin && (
            <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-3">
              {room.currentPlayerId && (room.status === 'live' || room.status === 'paused') && (
                <>
                  <button
                    disabled={busy || !room.currentBidderTeamId}
                    onClick={() => void handleSold()}
                    className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark SOLD
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleUnsold()}
                    className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Mark UNSOLD
                  </button>
                </>
              )}

              <select
                value={selectedNextId}
                onChange={(e) => setSelectedNextId(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-white/20 text-sm text-white max-w-[260px]"
              >
                <option value="">Next from Pool ({availablePool.length})</option>
                {availablePool.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.role} · {formatLakhs(p.basePriceLakhs)})
                  </option>
                ))}
              </select>

              <button
                disabled={busy || availablePool.length === 0}
                onClick={() => void handleStartNextPlayer(undefined, false)}
                className="min-h-[44px] px-5 rounded-xl bg-accent text-sm font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Announce Next Player
              </button>

              {unsoldPool.length > 0 && (
                <button
                  disabled={busy}
                  onClick={() => void handleStartNextPlayer(unsoldPool[0], true)}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Unsold Round ({unsoldPool.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Six Team Wallet Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {teams.map((t) => {
          const isLeading = room.currentBidderTeamId === t.teamId;
          return (
            <div
              key={t.teamId}
              className={`rounded-2xl p-4 bg-surface border transition-colors ${
                isLeading ? 'border-accent glow-accent' : 'border-hairline'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-md text-white"
                  style={{ backgroundColor: t.primaryColor }}
                >
                  {t.shortCode}
                </span>
                <span className="text-[11px] text-muted-ink font-mono-num">
                  {t.squadCount}/{room.maxSquadSize}
                </span>
              </div>
              <p className="font-semibold text-sm truncate mt-2">{t.name}</p>
              <p className="font-mono-num text-base font-bold text-accent mt-0.5">
                {formatBudgetCompact(t.budgetRemainingLakhs)}
              </p>
              <p className="text-[11px] text-muted-ink">
                OS {t.overseasCount}/{room.maxOverseas} · WK {t.wkCount}
              </p>
            </div>
          );
        })}
      </section>

      {/* Bid History + Live Chat */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold">Recent Bid History</h2>
          {currentBids.length === 0 ? (
            <p className="text-sm text-muted-ink py-6 text-center">No bids yet for this player.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {currentBids.map((b, i) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold">{b.teamName}</span>
                    {i === 0 && <span className="text-xs text-accent ml-2">Leading</span>}
                  </div>
                  <span className="font-mono-num font-bold">{formatLakhs(b.amountLakhs)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-hairline rounded-2xl p-5 flex flex-col gap-3 h-[340px]">
          <h2 className="font-display text-2xl font-bold">Live Room Chat</h2>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {chats.length === 0 ? (
              <p className="text-sm text-muted-ink text-center py-6">Say hello to the other five owners!</p>
            ) : (
              chats.map((c) => (
                <div key={c.id} className="text-sm bg-elevated rounded-xl px-3 py-2">
                  <span className="font-semibold mr-2" style={{ color: c.teamColor || 'var(--accent-primary)' }}>
                    {c.teamName || c.senderName}
                  </span>
                  <span className="text-main">{c.message}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void handleSendChat(e)} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={300}
              placeholder="Trash talk or auction banter..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-accent flex items-center justify-center cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
