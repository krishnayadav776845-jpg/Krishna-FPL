import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client (server-side only; never exposed to browser)
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const app = express();
app.use(express.json({ limit: '1mb' }));

// Simple health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
  });
});

// Helper: clean text guard
function str(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

// Helper: call Gemini Interactions API safely
async function askGemini(systemInstruction: string, prompt: string): Promise<string> {
  if (!ai) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Empty response from Gemini API.');
  }
  return text;
}

// 1. Safe server-side player photo lookup (strictly allowlisted Wikipedia REST API)
app.get('/api/players/photo-lookup', async (req: Request, res: Response) => {
  const playerName = str(req.query.name, 80);
  if (playerName.length < 2) {
    res.status(400).json({ error: 'Please provide a valid player name.' });
    return;
  }

  try {
    // Search Wikipedia API for cricket player article
    const searchUrl = new URL('https://en.wikipedia.org/w/api.php');
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('list', 'search');
    searchUrl.searchParams.set('srsearch', `${playerName} cricketer`);
    searchUrl.searchParams.set('format', 'json');
    searchUrl.searchParams.set('srlimit', '1');

    const searchResp = await fetch(searchUrl.toString(), {
      headers: { 'User-Agent': 'FriendsPremierLeague/1.0 (Educational Cricket Auction App)' },
      signal: AbortSignal.timeout(6000),
    });

    if (!searchResp.ok) {
      res.status(502).json({ error: 'Photo source unavailable.' });
      return;
    }

    const searchData = (await searchResp.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    const topTitle = searchData.query?.search?.[0]?.title;
    if (!topTitle) {
      res.json({ found: false, message: 'No verified portrait found. Upload manually or keep the avatar fallback.' });
      return;
    }

    // Fetch thumbnail summary from REST endpoint
    const safeTitle = encodeURIComponent(topTitle.replace(/ /g, '_'));
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${safeTitle}`;
    const summaryResp = await fetch(summaryUrl, {
      headers: { 'User-Agent': 'FriendsPremierLeague/1.0 (Educational Cricket Auction App)' },
      signal: AbortSignal.timeout(6000),
    });

    if (!summaryResp.ok) {
      res.json({ found: false, message: 'Could not retrieve summary photo.' });
      return;
    }

    const summary = (await summaryResp.json()) as {
      title?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    };

    const rawUrl = summary.originalimage?.source || summary.thumbnail?.source || '';
    const isAllowedImage =
      rawUrl.startsWith('https://upload.wikimedia.org/') ||
      rawUrl.startsWith('https://commons.wikimedia.org/');

    if (!isAllowedImage) {
      res.json({ found: false, title: summary.title, message: 'No Wikimedia portrait available for this player.' });
      return;
    }

    res.json({
      found: true,
      title: summary.title || topTitle,
      description: summary.description || '',
      extract: (summary.extract || '').slice(0, 320),
      photoUrl: rawUrl,
      source: 'Wikimedia Commons / Wikipedia',
    });
  } catch (err) {
    console.error('Photo lookup error:', err);
    res.status(502).json({ error: 'Unable to look up player photo right now.' });
  }
});

// 2. AI Cricket Assistant — Player Analysis
app.post('/api/ai/analyze-player', async (req: Request, res: Response) => {
  const player = req.body?.player;
  if (!player || typeof player.fullName !== 'string') {
    res.status(400).json({ error: 'Player details are required.' });
    return;
  }

  const safeName = str(player.fullName, 80);
  const role = str(player.role, 30);
  const country = str(player.country, 50);
  const batStyle = str(player.battingStyle, 40) || 'Not specified';
  const bowlStyle = str(player.bowlingStyle, 60) || 'Not specified';
  const overall = Number(player.ratingOverall) || 75;
  const batting = Number(player.ratingBatting) || 70;
  const bowling = Number(player.ratingBowling) || 50;
  const fielding = Number(player.ratingFielding) || 70;
  const basePriceLakhs = Number(player.basePriceLakhs) || 100;
  const statsNote = str(player.statsSummary, 300) || 'No verified official stats attached.';

  const sys = `You are the FPL Cricket Analyst. Produce crisp, practical T20 auction scouting reports in plain English.
Rules:
- Never invent career statistics (runs, wickets, averages, strike rates) that were not provided in the prompt.
- Clearly note that ratings are sample fantasy auction ratings.
- Focus on role fit, tactical value, strengths, watch-outs, and suggested bidding discipline.
- Keep the response under 170 words using clean short sections.`;

  const prompt = `Scout this player for a 6-team Friends Premier League T20 auction (₹100 Cr purse per team, 11–15 squad, max 4 overseas):
Name: ${safeName}
Country: ${country} (${player.isOverseas ? 'Overseas' : 'Indian'})
Role: ${role}
Batting Style: ${batStyle}
Bowling Style: ${bowlStyle}
Sample Auction Ratings (0-100, non-official): Overall ${overall}, Batting ${batting}, Bowling ${bowling}, Fielding ${fielding}
Base Price: ₹${basePriceLakhs} Lakhs
Provided Stats Note: ${statsNote}`;

  try {
    const analysis = await askGemini(sys, prompt);
    res.json({ analysis, source: 'gemini', isAiOpinion: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service error';
    if (message === 'GEMINI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'AI analysis is currently unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: `AI request failed: ${message}` });
  }
});

// 3. AI Cricket Assistant — Compare Two Players
app.post('/api/ai/compare-players', async (req: Request, res: Response) => {
  const { playerA, playerB } = req.body || {};
  if (!playerA?.fullName || !playerB?.fullName) {
    res.status(400).json({ error: 'Select two players to compare.' });
    return;
  }

  const fmt = (p: Record<string, unknown>) =>
    `${str(p.fullName, 80)} (${str(p.country, 40)}, ${str(p.role, 30)}, ${p.isOverseas ? 'Overseas' : 'Indian'}) — Sample Ratings: OVR ${Number(p.ratingOverall) || 0}, BAT ${Number(p.ratingBatting) || 0}, BOWL ${Number(p.ratingBowling) || 0}, FLD ${Number(p.ratingFielding) || 0}, Base ₹${Number(p.basePriceLakhs) || 0}L`;

  const sys = `You are the FPL Cricket Analyst comparing two T20 auction targets side by side.
- Never fabricate career stats or claim sample ratings are official.
- Give a crisp verdict on who fits better for different squad needs, purse impact, and captaincy/overseas slot cost.
- Keep it concise (under 180 words).`;

  try {
    const analysis = await askGemini(sys, `Compare for a 6-team T20 auction:\nPlayer A: ${fmt(playerA)}\nPlayer B: ${fmt(playerB)}`);
    res.json({ analysis, source: 'gemini', isAiOpinion: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service error';
    if (message === 'GEMINI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: `AI comparison failed: ${message}` });
  }
});

// 4. AI Cricket Assistant — Squad Balance, Weakness Detection, Playing XI & Captain Picks
app.post('/api/ai/team-analysis', async (req: Request, res: Response) => {
  const { teamName, budgetRemainingLakhs, maxOverseas, players, mode } = req.body || {};
  if (!Array.isArray(players)) {
    res.status(400).json({ error: 'Players list is required.' });
    return;
  }

  const squadLines = players.slice(0, 20).map((p: Record<string, unknown>) =>
    `- ${str(p.playerName || p.fullName, 60)} | ${str(p.role, 20)} | ${p.isOverseas ? 'OS' : 'IND'} | OVR ${Number(p.ratingOverall) || 0} BAT ${Number(p.ratingBatting) || 0} BOWL ${Number(p.ratingBowling) || 0} | ₹${Number(p.priceLakhs || p.basePriceLakhs) || 0}L`
  ).join('\n');

  const safeMode = str(mode, 40) || 'squad-report';
  const safeTeam = str(teamName, 60) || 'My Franchise';

  const modeTask: Record<string, string> = {
    'squad-report': 'Evaluate overall squad balance, highlight strengths, detect weaknesses, and suggest 2-3 ideal target roles for remaining auction slots.',
    'playing-xi': 'Recommend the best Playing XI (respecting max overseas cap, wicketkeeper, and bowling depth), suggest opening pair, batting order, Captain, and Vice-Captain.',
    'auction-strategy': 'Give crisp bidding advice based on remaining purse and missing roles (how much to conserve per open slot and which roles to prioritize).',
    'captain-pick': 'Pick the top Captain and Vice-Captain candidates from this squad with concise tactical reasoning.',
  };

  const sys = `You are the FPL Cricket Strategist advising a franchise owner.
- Do not fabricate real-world career stats. Only reference the provided squad and sample auction ratings.
- Clearly note opinions are AI-generated tactical suggestions.
- Keep responses sharp, scannable, and under 230 words.`;

  const prompt = `Team: ${safeTeam}
Remaining Purse: ₹${Number(budgetRemainingLakhs) || 0} Lakhs
Max Overseas in XI: ${Number(maxOverseas) || 4}
Squad (${players.length} players):
${squadLines || '(No players purchased yet)'}

Task: ${modeTask[safeMode] || modeTask['squad-report']}`;

  try {
    const analysis = await askGemini(sys, prompt);
    res.json({ analysis, source: 'gemini', isAiOpinion: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service error';
    if (message === 'GEMINI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: `AI squad analysis failed: ${message}` });
  }
});

// 5. AI Cricket Assistant — Freeform Q&A
app.post('/api/ai/ask', async (req: Request, res: Response) => {
  const question = str(req.body?.question, 500);
  const context = str(req.body?.context, 1000);
  if (question.length < 3) {
    res.status(400).json({ error: 'Please enter a cricket or auction question.' });
    return;
  }

  const sys = `You are the AI Cricket Assistant inside Friends Premier League (FPL).
- Help with T20 auction tactics, role analysis, team balance, and squad strategy.
- Never invent official career numbers; label subjective advice as AI-generated opinion.
- Keep answers concise, crisp, and actionable (under 200 words).`;

  try {
    const answer = await askGemini(sys, `${context ? `Current Context:\n${context}\n\n` : ''}User Question: ${question}`);
    res.json({ answer, source: 'gemini', isAiOpinion: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service error';
    if (message === 'GEMINI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: `AI assistant failed: ${message}` });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const altDist = path.resolve(process.cwd(), 'dist');
    const staticRoot = fs.existsSync(distPath) ? distPath : altDist;
    app.use(express.static(staticRoot));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(staticRoot, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FPL server running on http://0.0.0.0:${PORT} (mode: ${isProduction ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FPL server:', err);
  process.exit(1);
});
