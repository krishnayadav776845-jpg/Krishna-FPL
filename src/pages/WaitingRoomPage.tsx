import React from 'react';
import { Copy, Check, Users, Play, UserPlus, Wifi, WifiOff, Shield } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { updateRoomFields, updateTeamFields } from '../services/firestoreService';
import { formatBudgetCompact, getInitials, isSafeUrl } from '../utils/format';
import { friendlyFirestoreMessage } from '../firebase';

export const WaitingRoomPage: React.FC = () => {
  const { room, teams, myTeam, isRoomAdmin, navigate, showToast } = useFpl();
  const [copied, setCopied] = React.useState(false);

  if (!room) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <Users className="w-10 h-10 text-accent mx-auto" />
        <h1 className="font-display text-3xl font-bold">No Active Room</h1>
        <p className="text-sm text-muted-ink">Create a new auction room or join with a code shared by your friends.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={() => navigate('create-room')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
            Create Room
          </button>
          <button onClick={() => navigate('login')} className="min-h-[44px] px-5 py-2.5 rounded-xl border border-hairline text-sm font-medium cursor-pointer">
            Join with Code
          </button>
        </div>
      </div>
    );
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      showToast(`Room code ${room.code} copied!`, 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Share code: ${room.code}`, 'info');
    }
  };

  const toggleReady = async () => {
    if (!myTeam) return;
    try {
      await updateTeamFields(room.code, myTeam.teamId, {
        isReady: !myTeam.isReady,
        lastSeenMs: Date.now(),
      });
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const handleStartAuction = async () => {
    try {
      await updateRoomFields(room.code, { status: 'paused' });
      showToast('Auction room opened! Select the first player on the Live Stage.', 'success');
      navigate('auction');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  const slots = Array.from({ length: room.maxTeams }, (_, i) => teams[i] || null);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="bg-surface border border-hairline rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs text-muted-ink">Waiting Room · {teams.length}/{room.maxTeams} Owners Joined</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">{room.name}</h1>
          <p className="text-xs text-muted-ink">
            Purse {formatBudgetCompact(room.budgetPerTeamLakhs)} · Squad {room.minSquadSize}–{room.maxSquadSize} · Max {room.maxOverseas} Overseas · Inc ₹{room.defaultIncrementLakhs}L
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => void copyCode()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-elevated border border-hairline font-mono-num font-bold tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <span>{room.code}</span>
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-accent" />}
          </button>

          {!myTeam && (
            <button
              onClick={() => navigate('register-team')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Register My Team
            </button>
          )}

          {myTeam && (
            <button
              onClick={() => void toggleReady()}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border ${
                myTeam.isReady
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'border-hairline hover:bg-elevated'
              }`}
            >
              {myTeam.isReady ? 'Ready ✓' : 'Mark Ready'}
            </button>
          )}

          {isRoomAdmin && (
            <button
              onClick={() => void handleStartAuction()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              Enter Auction Stage
            </button>
          )}
        </div>
      </div>

      {/* Six Team-Owner Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {slots.map((team, idx) => (
          <div
            key={team ? team.teamId : `empty_${idx}`}
            className={`rounded-2xl border p-5 min-h-[144px] flex flex-col justify-between ${
              team ? 'bg-surface border-hairline' : 'bg-elevated/50 border-dashed border-hairline'
            }`}
          >
            {team ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {team.logoData && isSafeUrl(team.logoData) ? (
                      <img src={team.logoData} alt={team.name} className="w-12 h-12 rounded-xl object-cover shrink-0 border border-hairline" />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center font-display font-bold text-lg text-white shrink-0"
                        style={{ backgroundColor: team.primaryColor }}
                      >
                        {team.shortCode || getInitials(team.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-display text-xl font-bold truncate">{team.name}</p>
                      <p className="text-xs text-muted-ink truncate">{team.ownerName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs shrink-0">
                    {team.isOnline ? (
                      <>
                        <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-500">Online</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3.5 h-3.5 text-muted-ink" />
                        <span className="text-muted-ink">Offline</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 mt-2 border-t border-hairline text-xs">
                  <span className="font-mono-num font-semibold">{formatBudgetCompact(team.budgetRemainingLakhs)}</span>
                  <span className="flex items-center gap-2">
                    {team.ownerUid === room.adminUid && (
                      <span className="inline-flex items-center gap-1 text-accent font-medium">
                        <Shield className="w-3 h-3" /> Admin
                      </span>
                    )}
                    <span className={team.isReady ? 'text-emerald-500 font-semibold' : 'text-muted-ink'}>
                      {team.isReady ? 'Ready' : 'Waiting'}
                    </span>
                  </span>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center gap-1.5 text-muted-ink">
                <span className="font-display text-xl font-bold opacity-60">Slot 0{idx + 1}</span>
                <span className="text-xs">Waiting for friend to join with {room.code}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Go straight to auction banner for non-admins when live */}
      {!isRoomAdmin && room.status !== 'lobby' && (
        <div className="bg-surface border border-accent/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold">Auction is underway!</h2>
            <p className="text-sm text-muted-ink">Jump straight into the live bidding stage to see the current player and timers.</p>
          </div>
          <button
            onClick={() => navigate('auction')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer whitespace-nowrap"
          >
            Join Live Auction
          </button>
        </div>
      )}
    </div>
  );
};
