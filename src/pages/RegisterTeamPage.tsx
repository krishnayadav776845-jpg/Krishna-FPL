import React, { useState } from 'react';
import { Upload, ShieldCheck, ArrowRight } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { registerTeamInRoom } from '../services/firestoreService';
import { TEAM_COLOR_PRESETS, getInitials } from '../utils/format';
import { friendlyFirestoreMessage } from '../firebase';

function resizeImageFileToDataUrl(file: File, maxDim = 220): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const RegisterTeamPage: React.FC = () => {
  const { user, room, myTeam, navigate, showToast } = useFpl();
  const [ownerName, setOwnerName] = useState(myTeam?.ownerName || user?.displayName || '');
  const [name, setName] = useState(myTeam?.name || '');
  const [shortCode, setShortCode] = useState(myTeam?.shortCode || '');
  const [primaryColor, setPrimaryColor] = useState(myTeam?.primaryColor || TEAM_COLOR_PRESETS[0].primary);
  const [secondaryColor, setSecondaryColor] = useState(myTeam?.secondaryColor || TEAM_COLOR_PRESETS[0].secondary);
  const [logoData, setLogoData] = useState(myTeam?.logoData || '');
  const [busy, setBusy] = useState(false);

  if (!room) {
    return (
      <div className="max-w-lg mx-auto bg-surface border border-hairline rounded-2xl p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold">Join a Room First</h1>
        <p className="text-sm text-muted-ink">Enter a room code before registering your franchise.</p>
        <button onClick={() => navigate('login')} className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent font-semibold text-sm cursor-pointer">
          Enter Room Code
        </button>
      </div>
    );
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setLogoData(dataUrl);
      showToast('Team emblem ready.', 'success');
    } catch {
      showToast('Could not process that image.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim()) return;
    setBusy(true);
    try {
      const finalShort = (shortCode.trim() || getInitials(name)).toUpperCase().slice(0, 5);
      await registerTeamInRoom(room, {
        name,
        shortCode: finalShort,
        primaryColor,
        secondaryColor,
        logoData,
        ownerName,
      });
      showToast(`${name} saved in room ${room.code}!`, 'success');
      navigate('waiting-room');
    } catch (error) {
      showToast(friendlyFirestoreMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-8">
      <div>
        <p className="text-xs text-muted-ink">Room {room.code} · {room.name}</p>
        <h1 className="font-display text-4xl font-bold">{myTeam ? 'Edit Franchise Profile' : 'Register Your Franchise'}</h1>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="bg-surface border border-hairline rounded-2xl p-6 space-y-6">
        {/* Live Preview */}
        <div
          className="rounded-2xl p-5 flex items-center gap-4 border border-white/10"
          style={{
            background: `linear-gradient(135deg, ${secondaryColor}, ${primaryColor}33)`,
          }}
        >
          {logoData ? (
            <img src={logoData} alt="Team emblem" className="w-16 h-16 rounded-2xl object-cover border border-white/20" />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-display text-2xl font-bold text-white border border-white/25"
              style={{ backgroundColor: primaryColor }}
            >
              {(shortCode || getInitials(name || 'FP')).toUpperCase().slice(0, 4)}
            </div>
          )}
          <div className="text-white min-w-0">
            <p className="font-display text-3xl font-bold truncate">{name || 'Your Franchise Name'}</p>
            <p className="text-xs text-white/80 truncate">{ownerName || 'Owner Name'} · Starting Purse ₹{(room.budgetPerTeamLakhs / 100).toFixed(0)} Cr</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Owner Name</span>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              maxLength={80}
              placeholder="e.g. Krishna"
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-ink">Short Code (2–5 letters)</span>
            <input
              type="text"
              value={shortCode}
              onChange={(e) => setShortCode(e.target.value.toUpperCase().slice(0, 5))}
              placeholder="e.g. RYK"
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline font-mono-num uppercase text-sm focus:outline-none focus:border-accent"
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-muted-ink">Custom Team Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Royal Strikers"
              className="w-full min-h-[44px] px-4 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
            />
          </label>
        </div>

        {/* Color Presets */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-ink">Franchise Colours</span>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {TEAM_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                title={preset.name}
                onClick={() => {
                  setPrimaryColor(preset.primary);
                  setSecondaryColor(preset.secondary);
                }}
                className={`h-10 rounded-xl border-2 cursor-pointer transition-transform active:scale-95 ${
                  primaryColor === preset.primary ? 'border-white ring-2 ring-accent' : 'border-transparent'
                }`}
                style={{ background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})` }}
              />
            ))}
          </div>
        </div>

        {/* Logo Upload */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="min-h-[44px] px-4 py-2 rounded-xl border border-hairline hover:bg-elevated text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4 text-accent" />
            <span>Upload Team Logo</span>
            <input type="file" accept="image/*" onChange={(e) => void handleLogoUpload(e)} className="hidden" />
          </label>
          {logoData && (
            <button
              type="button"
              onClick={() => setLogoData('')}
              className="text-xs text-muted-ink hover:text-main underline cursor-pointer"
            >
              Remove logo
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{busy ? 'Saving...' : myTeam ? 'Update Franchise' : 'Confirm Team Slot'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
