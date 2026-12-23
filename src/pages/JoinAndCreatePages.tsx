import React, { useState } from 'react';
import { LogIn, KeyRound, PlusCircle, LogOut, ArrowRight } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { createAuctionRoom, verifyRoomExists } from '../services/firestoreService';
import { generateRoomCode, sanitizeRoomCode } from '../utils/format';
import { friendlyFirestoreMessage } from '../firebase';

export const LoginJoinPage: React.FC = () => {
  const { user, signInGoogle, logout, setActiveRoomId, activeRoomId, navigate, showToast } = useFpl();
  const [codeInput, setCodeInput] = useState(activeRoomId || '');
  const [busy, setBusy] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in with Google first.', 'error');
      return;
    }
    const clean = sanitizeRoomCode(codeInput);
    if (clean.length < 3) {
      showToast('Enter a valid room code (at least 3 characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      const found = await verifyRoomExists(clean);
      if (!found) {
        showToast(`No auction room found for code "${clean}".`, 'error');
        return;
      }
      setActiveRoomId(found.code);
      showToast(`Joined ${found.name} (${found.code})`, 'success');
      navigate('waiting-room');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
      <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold">Account Sign-In</h1>
          <p className="text-sm text-muted-ink">Google Sign-In keeps your franchise slot, votes, and wallet linked across devices.</p>
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-elevated">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'User'} className="w-11 h-11 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-accent flex items-center justify-center font-bold">
                  {(user.displayName || 'U')[0]}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{user.displayName}</p>
                <p className="text-xs text-muted-ink truncate">{user.emailVerified ? 'Verified Account' : 'Verification Required'}</p>
              </div>
            </div>
            <button
              onClick={() => void logout()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-hairline hover:bg-elevated text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            onClick={() => void signInGoogle()}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Continue with Google
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleJoin(e)} className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-3xl font-bold">Join Auction Room</h2>
          <p className="text-sm text-muted-ink">Enter the private room code shared by your Admin / Auctioneer.</p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-ink">Room Code</span>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-muted-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. FPL2027"
              maxLength={16}
              className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-elevated border border-hairline font-mono-num uppercase tracking-wider text-base focus:outline-none focus:border-accent"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={busy || !user}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <span>{busy ? 'Checking Room...' : 'Enter Waiting Room'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => navigate('create-room')}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-hairline hover:bg-elevated text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 text-accent" />
          Or Create a New Room
        </button>
      </form>
    </div>
  );
};

export const CreateRoomPage: React.FC = () => {
  const { user, signInGoogle, setActiveRoomId, navigate, showToast } = useFpl();
  const [name, setName] = useState('Friends Premier League 2027');
  const [code, setCode] = useState(() => generateRoomCode());
  const [adminOwnsTeam, setAdminOwnsTeam] = useState(true);
  const [maxTeams, setMaxTeams] = useState(6);
  const [budgetCr, setBudgetCr] = useState(100);
  const [maxSquadSize, setMaxSquadSize] = useState(15);
  const [minSquadSize, setMinSquadSize] = useState(11);
  const [maxOverseas, setMaxOverseas] = useState(4);
  const [minWicketkeepers, setMinWicketkeepers] = useState(1);
  const [defaultIncrementLakhs, setDefaultIncrementLakhs] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(20);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInGoogle();
      return;
    }
    setBusy(true);
    try {
      const createdCode = await createAuctionRoom({
        code,
        name,
        adminOwnsTeam,
        maxTeams,
        budgetPerTeamLakhs: budgetCr * 100,
        maxSquadSize,
        minSquadSize,
        maxOverseas,
        minWicketkeepers,
        defaultIncrementLakhs,
        timerSeconds,
      });
      setActiveRoomId(createdCode);
      showToast(`Room ${createdCode} created! Share it with your friends.`, 'success');
      navigate(adminOwnsTeam ? 'register-team' : 'waiting-room');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="font-display text-4xl font-bold">Create Private Auction Room</h1>
        <p className="text-sm text-muted-ink mt-1">Configure purse, squad limits, bid increments, and countdown timer before inviting five friends.</p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-muted-ink">League / Room Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Unique Room Code</span>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(sanitizeRoomCode(e.target.value))}
                maxLength={16}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num uppercase tracking-wider text-sm focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={() => setCode(generateRoomCode())}
                className="min-h-[44px] px-3 rounded-xl border border-hairline hover:bg-elevated text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                Random
              </button>
            </div>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Total Team Slots (max 6)</span>
            <input
              type="number"
              min={2}
              max={6}
              value={maxTeams}
              onChange={(e) => setMaxTeams(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Budget Per Team (₹ Crore)</span>
            <input
              type="number"
              min={10}
              max={1000}
              value={budgetCr}
              onChange={(e) => setBudgetCr(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Default Bid Increment (₹ Lakhs)</span>
            <input
              type="number"
              min={5}
              max={500}
              value={defaultIncrementLakhs}
              onChange={(e) => setDefaultIncrementLakhs(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Min Squad Size</span>
            <input
              type="number"
              min={1}
              max={maxSquadSize}
              value={minSquadSize}
              onChange={(e) => setMinSquadSize(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Max Squad Size</span>
            <input
              type="number"
              min={5}
              max={25}
              value={maxSquadSize}
              onChange={(e) => setMaxSquadSize(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Max Overseas Players</span>
            <input
              type="number"
              min={0}
              max={11}
              value={maxOverseas}
              onChange={(e) => setMaxOverseas(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Min Wicketkeepers</span>
            <input
              type="number"
              min={0}
              max={5}
              value={minWicketkeepers}
              onChange={(e) => setMinWicketkeepers(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Countdown Timer (seconds)</span>
            <input
              type="number"
              min={5}
              max={120}
              value={timerSeconds}
              onChange={(e) => setTimerSeconds(Number(e.target.value))}
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num text-sm focus:outline-none focus:border-accent"
            />
          </label>
        </div>

        <label className="flex items-center gap-3 p-3.5 rounded-xl bg-elevated cursor-pointer">
          <input
            type="checkbox"
            checked={adminOwnsTeam}
            onChange={(e) => setAdminOwnsTeam(e.target.checked)}
            className="w-4 h-4 accent-amber-500"
          />
          <span className="text-sm">I also want to own a team and bid while acting as Admin / Auctioneer</span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>{user ? (busy ? 'Creating Room...' : 'Create Private Room') : 'Sign in & Create Room'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
