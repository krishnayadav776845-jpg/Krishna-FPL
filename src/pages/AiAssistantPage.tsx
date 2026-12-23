import React, { useMemo, useState } from 'react';
import { Bot, Sparkles, Scale, ShieldAlert, Send, Image as ImageIcon } from 'lucide-react';
import { useFpl } from '../context/FplContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { formatLakhs } from '../utils/format';

export const AiAssistantPage: React.FC = () => {
  const { players, myTeam, soldPlayers, room, selectedPlayerId, setSelectedPlayerId, showToast } = useFpl();
  const [tab, setTab] = useState<'scout' | 'compare' | 'squad' | 'ask'>('scout');
  const [compareId, setCompareId] = useState('');
  const [squadMode, setSquadMode] = useState<'squad-report' | 'playing-xi' | 'auction-strategy' | 'captain-pick'>('squad-report');
  const [question, setQuestion] = useState('');
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchedPhoto, setFetchedPhoto] = useState<{ url: string; extract: string; source: string } | null>(null);

  const playerA = useMemo(
    () => players.find((p) => p.id === selectedPlayerId) || players[0] || null,
    [players, selectedPlayerId]
  );
  const playerB = useMemo(
    () => players.find((p) => p.id === compareId) || players.find((p) => p.id !== playerA?.id) || null,
    [players, compareId, playerA]
  );
  const mySquad = useMemo(
    () => (myTeam ? soldPlayers.filter((s) => s.teamId === myTeam.teamId) : []),
    [soldPlayers, myTeam]
  );

  const runApi = async (url: string, body: unknown) => {
    setLoading(true);
    setOutput('');
    setErrorMsg('');
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as { analysis?: string; answer?: string; error?: string };
      if (!resp.ok) {
        setErrorMsg(data.error || 'AI service returned an error.');
        return;
      }
      setOutput(data.analysis || data.answer || '');
    } catch {
      setErrorMsg('Unable to reach the AI server endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookupPhoto = async () => {
    if (!playerA) return;
    setFetchedPhoto(null);
    try {
      const res = await fetch(`/api/players/photo-lookup?name=${encodeURIComponent(playerA.fullName)}`);
      const data = (await res.json()) as { found?: boolean; photoUrl?: string; extract?: string; source?: string; message?: string };
      if (data.found && data.photoUrl) {
        setFetchedPhoto({ url: data.photoUrl, extract: data.extract || '', source: data.source || 'Wikimedia' });
      } else {
        showToast(data.message || 'No photo available.', 'info');
      }
    } catch {
      showToast('Photo search failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-ink">AI-Generated Opinions · Non-Official Fantasy Ratings</p>
          <h1 className="font-display text-4xl font-bold flex items-center gap-2.5">
            <Bot className="w-8 h-8 text-accent" />
            AI Cricket Assistant
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-elevated p-1 rounded-xl">
          {[
            { id: 'scout', label: 'Player Scout' },
            { id: 'compare', label: 'Compare Two' },
            { id: 'squad', label: 'Squad Strategy' },
            { id: 'ask', label: 'Ask Analyst' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id as typeof tab);
                setOutput('');
                setErrorMsg('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-surface text-main shadow-sm' : 'text-muted-ink hover:text-main'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-6 space-y-5">
          {tab === 'scout' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-ink">Select Player</span>
                <select
                  value={playerA?.id || ''}
                  onChange={(e) => {
                    setSelectedPlayerId(e.target.value);
                    setFetchedPhoto(null);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-hairline text-sm"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.role})</option>
                  ))}
                </select>
              </label>

              {playerA ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <PlayerAvatar
                      name={playerA.fullName}
                      photoUrl={fetchedPhoto?.url || playerA.photoUrl}
                      role={playerA.role}
                      size="lg"
                    />
                    <div className="space-y-1">
                      <h2 className="font-display text-2xl font-bold">{playerA.fullName}</h2>
                      <p className="text-xs text-muted-ink">{playerA.country} · {playerA.role}</p>
                      <p className="text-xs font-mono-num text-accent">
                        Base {formatLakhs(playerA.basePriceLakhs)} · OVR {playerA.ratingOverall}
                      </p>
                    </div>
                  </div>
                  {fetchedPhoto?.extract && (
                    <p className="text-xs text-muted-ink bg-elevated rounded-xl p-3">
                      <strong className="text-main">Verified Summary ({fetchedPhoto.source}):</strong> {fetchedPhoto.extract}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-xs">
                    <div className="bg-elevated rounded-xl p-2.5"><p className="text-muted-ink">BAT</p><p className="text-lg font-bold">{playerA.ratingBatting}</p></div>
                    <div className="bg-elevated rounded-xl p-2.5"><p className="text-muted-ink">BOWL</p><p className="text-lg font-bold">{playerA.ratingBowling}</p></div>
                    <div className="bg-elevated rounded-xl p-2.5"><p className="text-muted-ink">FLD</p><p className="text-lg font-bold">{playerA.ratingFielding}</p></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={loading}
                      onClick={() => void runApi('/api/ai/analyze-player', { player: playerA })}
                      className="flex-1 min-h-[44px] px-4 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      {loading ? 'Analyzing...' : 'Generate AI Scouting'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLookupPhoto()}
                      className="min-h-[44px] px-4 rounded-xl border border-hairline hover:bg-elevated text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-accent" />
                      Fetch Photo
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-ink">Load players in the Player Database first.</p>
              )}
            </>
          )}

          {tab === 'compare' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs text-muted-ink">Player A</span>
                <select
                  value={playerA?.id || ''}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-hairline text-sm"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.role})</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted-ink">Player B</span>
                <select
                  value={playerB?.id || ''}
                  onChange={(e) => setCompareId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-hairline text-sm"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.role})</option>
                  ))}
                </select>
              </label>

              {playerA && playerB && (
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono-num bg-elevated rounded-xl p-3">
                  <div className="font-semibold text-accent truncate">{playerA.fullName.split(' ')[0]}</div>
                  <div className="text-muted-ink">Metric</div>
                  <div className="font-semibold text-accent truncate">{playerB.fullName.split(' ')[0]}</div>
                  <div>{playerA.ratingOverall}</div><div className="text-muted-ink">OVR</div><div>{playerB.ratingOverall}</div>
                  <div>{playerA.ratingBatting}</div><div className="text-muted-ink">BAT</div><div>{playerB.ratingBatting}</div>
                  <div>{playerA.ratingBowling}</div><div className="text-muted-ink">BOWL</div><div>{playerB.ratingBowling}</div>
                  <div>{formatLakhs(playerA.basePriceLakhs)}</div><div className="text-muted-ink">Base</div><div>{formatLakhs(playerB.basePriceLakhs)}</div>
                </div>
              )}

              <button
                disabled={loading || !playerA || !playerB}
                onClick={() => void runApi('/api/ai/compare-players', { playerA, playerB })}
                className="w-full min-h-[46px] px-4 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Scale className="w-4 h-4" />
                {loading ? 'Comparing...' : 'Run AI Comparison'}
              </button>
            </div>
          )}

          {tab === 'squad' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="font-semibold text-sm">{myTeam ? `${myTeam.name} (${mySquad.length} players)` : 'No Team Registered Yet'}</p>
                <p className="text-xs text-muted-ink">
                  {myTeam ? `Remaining Purse: ${formatLakhs(myTeam.budgetRemainingLakhs)}` : 'Register your team in a room for personalized squad insights.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'squad-report', label: 'Balance & Weaknesses' },
                  { id: 'playing-xi', label: 'Playing XI Suggestion' },
                  { id: 'auction-strategy', label: 'Auction Bid Strategy' },
                  { id: 'captain-pick', label: 'Captain & VC Picks' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSquadMode(m.id as typeof squadMode)}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                      squadMode === m.id ? 'bg-accent border-transparent font-semibold' : 'bg-elevated border-hairline'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                disabled={loading || !myTeam}
                onClick={() =>
                  void runApi('/api/ai/team-analysis', {
                    teamName: myTeam?.name,
                    budgetRemainingLakhs: myTeam?.budgetRemainingLakhs,
                    maxOverseas: room?.maxOverseas || 4,
                    players: mySquad,
                    mode: squadMode,
                  })
                }
                className="w-full min-h-[46px] px-4 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Sparkles className="w-4 h-4" />
                {loading ? 'Analyzing Squad...' : 'Generate AI Advice'}
              </button>
            </div>
          )}

          {tab === 'ask' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim()) return;
                void runApi('/api/ai/ask', {
                  question,
                  context: myTeam
                    ? `Team ${myTeam.name}, Wallet ${formatLakhs(myTeam.budgetRemainingLakhs)}, Squad ${mySquad.length} players.`
                    : `Auction pool has ${players.length} players.`,
                });
              }}
              className="space-y-4"
            >
              <label className="block space-y-1.5">
                <span className="text-xs text-muted-ink">Ask about auction strategy, players, or squad roles</span>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="e.g. How much should I save for death bowlers in a ₹100 Cr 6-team auction?"
                  className="w-full p-3.5 rounded-xl bg-elevated border border-hairline text-sm focus:outline-none focus:border-accent"
                />
              </label>
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="w-full min-h-[46px] px-4 rounded-xl bg-accent font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
                {loading ? 'Thinking...' : 'Ask AI Analyst'}
              </button>
            </form>
          )}
        </div>

        {/* Output Panel */}
        <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6 min-h-[280px] flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-hairline mb-4">
            <h2 className="font-display text-2xl font-bold">Analyst Briefing</h2>
            <span className="text-xs text-muted-ink">AI-Generated Opinion</span>
          </div>

          {loading ? (
            <div className="space-y-3 py-6">
              <div className="h-4 bg-elevated rounded w-3/4 animate-pulse" />
              <div className="h-4 bg-elevated rounded w-full animate-pulse" />
              <div className="h-4 bg-elevated rounded w-5/6 animate-pulse" />
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-400 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : output ? (
            <div className="text-sm leading-relaxed whitespace-pre-wrap text-main">{output}</div>
          ) : (
            <p className="text-sm text-muted-ink py-10 text-center">
              Select a player, comparison, or squad tool on the left to generate a live tactical report.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
