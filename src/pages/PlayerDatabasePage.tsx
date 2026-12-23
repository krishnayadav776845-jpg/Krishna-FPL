import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Database,
  Plus,
  Search,
  Upload,
  Download,
  Star,
  Sparkles,
  Trash2,
  Edit3,
  Gavel,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { useFpl } from '../context/FplContext';
import {
  putPlayerOnBlock,
  removePlayer,
  savePlayer,
  seedSamplePlayers,
} from '../services/firestoreService';
import type { PlayerRecord, PlayerRole } from '../types';
import { formatLakhs } from '../utils/format';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { friendlyFirestoreMessage } from '../firebase';

const ROLES: PlayerRole[] = ['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'];

export const PlayerDatabasePage: React.FC = () => {
  const {
    players,
    reloadPlayers,
    isGlobalAdmin,
    isRoomAdmin,
    room,
    soldPlayers,
    wishlistIds,
    toggleWishlist,
    setSelectedPlayerId,
    navigate,
    showToast,
  } = useFpl();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [originFilter, setOriginFilter] = useState<'ALL' | 'IND' | 'OS' | 'WISH'>('ALL');
  const [editing, setEditing] = useState<Partial<PlayerRecord> | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoLookupLoading, setPhotoLookupLoading] = useState(false);

  const canManage = isGlobalAdmin || isRoomAdmin;
  const soldById = useMemo(() => {
    const map = new Map<string, { teamName: string; priceLakhs: number }>();
    soldPlayers.forEach((s) => map.set(s.playerId, { teamName: s.teamName, priceLakhs: s.priceLakhs }));
    return map;
  }, [soldPlayers]);

  const filtered = useMemo(() => {
    return players.filter((p) => {
      if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
      if (originFilter === 'IND' && p.isOverseas) return false;
      if (originFilter === 'OS' && !p.isOverseas) return false;
      if (originFilter === 'WISH' && !wishlistIds.includes(p.id)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.country.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [players, roleFilter, originFilter, search, wishlistIds]);

  const handleSeed = async () => {
    setBusy(true);
    try {
      const useCustom = !isGlobalAdmin && Boolean(room);
      const count = await seedSamplePlayers(room?.code, useCustom);
      await reloadPlayers();
      showToast(`Loaded ${count} sample cricket players (non-official ratings).`, 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.fullName || !editing?.country) return;
    setBusy(true);
    try {
      const useCustom = editing.isCustom ?? (!isGlobalAdmin && Boolean(room));
      await savePlayer(
        {
          id: editing.id,
          fullName: editing.fullName,
          country: editing.country,
          age: editing.age,
          role: (editing.role || 'Batter') as PlayerRole,
          battingStyle: editing.battingStyle || 'Right-hand bat',
          bowlingStyle: editing.bowlingStyle || 'None',
          isOverseas: Boolean(editing.isOverseas),
          photoUrl: editing.photoUrl || '',
          ratingOverall: Number(editing.ratingOverall) || 80,
          ratingBatting: Number(editing.ratingBatting) || 75,
          ratingBowling: Number(editing.ratingBowling) || 50,
          ratingFielding: Number(editing.ratingFielding) || 75,
          basePriceLakhs: Number(editing.basePriceLakhs) || 100,
          statsSummary: editing.statsSummary || '',
          isSampleRating: true,
        },
        { roomId: room?.code, isCustom: useCustom }
      );
      await reloadPlayers();
      setEditing(null);
      showToast('Player saved!', 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: PlayerRecord) => {
    setBusy(true);
    try {
      await removePlayer(p.id, { roomId: room?.code, isCustom: Boolean(p.isCustom) });
      await reloadPlayers();
      showToast(`Removed ${p.fullName}.`, 'info');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoLookup = async () => {
    if (!editing?.fullName) return;
    setPhotoLookupLoading(true);
    try {
      const res = await fetch(`/api/players/photo-lookup?name=${encodeURIComponent(editing.fullName)}`);
      const data = (await res.json()) as { found?: boolean; photoUrl?: string; extract?: string; message?: string };
      if (data.found && data.photoUrl) {
        setEditing((prev) => ({
          ...prev,
          photoUrl: data.photoUrl,
          statsSummary: prev?.statsSummary || data.extract || '',
        }));
        showToast('Photo retrieved from Wikimedia Commons!', 'success');
      } else {
        showToast(data.message || 'No matching photo found.', 'info');
      }
    } catch {
      showToast('Unable to look up photo right now.', 'error');
    } finally {
      setPhotoLookupLoading(false);
    }
  };

  const handleExportExcel = () => {
    const rows = players.map((p) => ({
      ID: p.id,
      Name: p.fullName,
      Country: p.country,
      Role: p.role,
      Overseas: p.isOverseas ? 'Yes' : 'No',
      BattingStyle: p.battingStyle || '',
      BowlingStyle: p.bowlingStyle || '',
      OverallRating: p.ratingOverall,
      BattingRating: p.ratingBatting,
      BowlingRating: p.ratingBowling,
      FieldingRating: p.ratingFielding,
      BasePriceLakhs: p.basePriceLakhs,
      Notes: p.statsSummary || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'FPL Players');
    XLSX.writeFile(wb, 'fpl_player_database.xlsx');
    showToast('Exported player database to Excel.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const useCustom = !isGlobalAdmin && Boolean(room);
      let imported = 0;
      for (const row of rows.slice(0, 60)) {
        const fullName = String(row.Name || row.fullName || '').trim();
        if (!fullName) continue;
        const country = String(row.Country || row.country || 'India').trim();
        const roleRaw = String(row.Role || row.role || 'Batter');
        const role: PlayerRole = ROLES.includes(roleRaw as PlayerRole) ? (roleRaw as PlayerRole) : 'Batter';
        await savePlayer(
          {
            fullName,
            country,
            role,
            battingStyle: String(row.BattingStyle || row.battingStyle || ''),
            bowlingStyle: String(row.BowlingStyle || row.bowlingStyle || ''),
            isOverseas: String(row.Overseas || '').toLowerCase() === 'yes' || country.toLowerCase() !== 'india',
            ratingOverall: Number(row.OverallRating || row.ratingOverall || 80),
            ratingBatting: Number(row.BattingRating || row.ratingBatting || 75),
            ratingBowling: Number(row.BowlingRating || row.ratingBowling || 55),
            ratingFielding: Number(row.FieldingRating || row.ratingFielding || 75),
            basePriceLakhs: Number(row.BasePriceLakhs || row.basePriceLakhs || 100),
            statsSummary: String(row.Notes || row.statsSummary || 'Imported player record.'),
            isSampleRating: true,
          },
          { roomId: room?.code, isCustom: useCustom }
        );
        imported++;
      }
      await reloadPlayers();
      showToast(`Imported ${imported} players successfully!`, 'success');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSendToBlock = async (p: PlayerRecord) => {
    if (!room) return;
    try {
      await putPlayerOnBlock(room, p, false);
      showToast(`${p.fullName} is now on the auction block!`, 'success');
      navigate('auction');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-ink">Player Database & Management Centre · Sample ratings are non-official placeholders</p>
          <h1 className="font-display text-4xl font-bold">Cricket Player Pool</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && players.length === 0 && (
            <button
              disabled={busy}
              onClick={() => void handleSeed()}
              className="min-h-[42px] px-4 rounded-xl bg-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Load 30 Sample Players
            </button>
          )}
          {canManage && (
            <>
              <button
                onClick={() =>
                  setEditing({
                    fullName: '',
                    country: 'India',
                    role: 'Batter',
                    isOverseas: false,
                    ratingOverall: 82,
                    ratingBatting: 82,
                    ratingBowling: 30,
                    ratingFielding: 80,
                    basePriceLakhs: 100,
                  })
                }
                className="min-h-[42px] px-4 rounded-xl bg-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Player
              </button>
              <label className="min-h-[42px] px-3.5 rounded-xl border border-hairline hover:bg-elevated text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-accent" />
                Import CSV/Excel
                <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => void handleImportFile(e)} className="hidden" />
              </label>
            </>
          )}
          <button
            onClick={handleExportExcel}
            disabled={players.length === 0}
            className="min-h-[42px] px-3.5 rounded-xl border border-hairline hover:bg-elevated text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-hairline rounded-2xl p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-ink absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search player name, country, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 bg-elevated p-1 rounded-xl">
          {(['ALL', ...ROLES] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                roleFilter === r ? 'bg-surface text-main shadow-sm' : 'text-muted-ink hover:text-main'
              }`}
            >
              {r === 'ALL' ? 'All Roles' : r}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 bg-elevated p-1 rounded-xl">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'IND', label: 'Indian' },
            { id: 'OS', label: 'Overseas' },
            { id: 'WISH', label: 'Wishlist' },
          ].map((o) => (
            <button
              key={o.id}
              onClick={() => setOriginFilter(o.id as typeof originFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                originFilter === o.id ? 'bg-surface text-main shadow-sm' : 'text-muted-ink hover:text-main'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Player Grid */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-2xl p-10 text-center space-y-3">
          <Database className="w-10 h-10 text-accent mx-auto" />
          <h2 className="font-display text-2xl font-bold">No Players Found</h2>
          <p className="text-sm text-muted-ink">
            {canManage
              ? 'Click "Load 30 Sample Players" above or add custom players to populate the auction pool.'
              : 'Ask your Admin to load players into the auction pool.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const sold = soldById.get(p.id);
            const wished = wishlistIds.includes(p.id);
            return (
              <div key={p.id} className="bg-surface border border-hairline rounded-2xl p-4 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <PlayerAvatar name={p.fullName} photoUrl={p.photoUrl} role={p.role} size="lg" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-2xl font-bold leading-tight truncate">{p.fullName}</h3>
                      <button
                        onClick={() => toggleWishlist(p.id)}
                        className="p-1.5 rounded-lg hover:bg-elevated cursor-pointer shrink-0"
                        aria-label="Toggle wishlist"
                      >
                        <Star className={`w-4 h-4 ${wished ? 'fill-amber-400 text-amber-400' : 'text-muted-ink'}`} />
                      </button>
                    </div>
                    <p className="text-xs text-muted-ink">
                      {p.role} · {p.country} · {p.isOverseas ? 'Overseas' : 'Indian'}
                    </p>
                    <p className="text-xs font-mono-num">
                      <span className="font-semibold text-accent">Base {formatLakhs(p.basePriceLakhs)}</span>
                      <span className="mx-1.5 text-muted-ink">·</span>
                      <span>OVR {p.ratingOverall}</span>
                      <span className="mx-1.5 text-muted-ink">·</span>
                      <span className="text-muted-ink">BAT {p.ratingBatting} / BOWL {p.ratingBowling}</span>
                    </p>
                    {sold && (
                      <p className="text-xs font-semibold text-emerald-500">
                        Sold to {sold.teamName} ({formatLakhs(sold.priceLakhs)})
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-hairline">
                  <button
                    onClick={() => {
                      setSelectedPlayerId(p.id);
                      navigate('ai-assistant');
                    }}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-elevated hover:bg-elevated/80 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-accent" />
                    AI Scout
                  </button>
                  {isRoomAdmin && room && !sold && (
                    <button
                      onClick={() => void handleSendToBlock(p)}
                      className="min-h-[38px] px-3 rounded-lg bg-accent text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      Auction
                    </button>
                  )}
                  {canManage && (isGlobalAdmin || p.isCustom) && (
                    <>
                      <button
                        onClick={() => setEditing(p)}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-hairline hover:bg-elevated flex items-center justify-center cursor-pointer"
                        aria-label="Edit player"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void handleDelete(p)}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-hairline hover:bg-rose-500/10 text-rose-500 flex items-center justify-center cursor-pointer"
                        aria-label="Delete player"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Player Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="bg-surface border border-hairline rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-bold">{editing.id ? 'Edit Player' : 'Add New Player'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="p-2 rounded-lg hover:bg-elevated cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <PlayerAvatar name={editing.fullName || 'New Player'} photoUrl={editing.photoUrl} role={editing.role} size="lg" />
              <div className="space-y-2 flex-1">
                <button
                  type="button"
                  disabled={photoLookupLoading || !editing.fullName}
                  onClick={() => void handlePhotoLookup()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-elevated border border-hairline text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-accent" />
                  {photoLookupLoading ? 'Searching...' : 'Auto-Fetch Verified Photo'}
                </button>
                <input
                  type="url"
                  placeholder="Or paste image HTTPS URL"
                  value={editing.photoUrl || ''}
                  onChange={(e) => setEditing((prev) => ({ ...prev, photoUrl: e.target.value }))}
                  className="w-full min-h-[38px] px-3 rounded-lg bg-elevated border border-hairline text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="col-span-2 space-y-1">
                <span className="text-xs text-muted-ink">Full Name</span>
                <input
                  required
                  value={editing.fullName || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Country</span>
                <input
                  required
                  value={editing.country || ''}
                  onChange={(e) =>
                    setEditing((p) => ({
                      ...p,
                      country: e.target.value,
                      isOverseas: e.target.value.trim().toLowerCase() !== 'india',
                    }))
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Role</span>
                <select
                  value={editing.role || 'Batter'}
                  onChange={(e) => setEditing((p) => ({ ...p, role: e.target.value as PlayerRole }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Base Price (₹ Lakhs)</span>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={editing.basePriceLakhs ?? 100}
                  onChange={(e) => setEditing((p) => ({ ...p, basePriceLakhs: Number(e.target.value) }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Overall Rating (1–100)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editing.ratingOverall ?? 80}
                  onChange={(e) => setEditing((p) => ({ ...p, ratingOverall: Number(e.target.value) }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Batting</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editing.ratingBatting ?? 75}
                  onChange={(e) => setEditing((p) => ({ ...p, ratingBatting: Number(e.target.value) }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Bowling</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editing.ratingBowling ?? 50}
                  onChange={(e) => setEditing((p) => ({ ...p, ratingBowling: Number(e.target.value) }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-ink">Fielding</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editing.ratingFielding ?? 75}
                  onChange={(e) => setEditing((p) => ({ ...p, ratingFielding: Number(e.target.value) }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-elevated border border-hairline font-mono-num"
                />
              </label>
              <label className="flex items-center gap-2 pt-4">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isOverseas)}
                  onChange={(e) => setEditing((p) => ({ ...p, isOverseas: e.target.checked }))}
                  className="accent-amber-500"
                />
                <span className="text-xs">Overseas Player</span>
              </label>
              <label className="col-span-2 space-y-1">
                <span className="text-xs text-muted-ink">Verified Bio / Notes</span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={editing.statsSummary || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, statsSummary: e.target.value }))}
                  className="w-full p-3 rounded-xl bg-elevated border border-hairline text-xs"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] px-4 rounded-xl border border-hairline text-sm cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="min-h-[42px] px-5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
                {busy ? 'Saving...' : 'Save Player'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
