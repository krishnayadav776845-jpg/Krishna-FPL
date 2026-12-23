import type { BatterLine, BowlerLine, SoldPlayerDoc, TeamDoc } from '../types';

export interface SimulatedResult {
  tossSummary: string;
  resultSummary: string;
  winnerTeamId: string;
  winnerTeamName: string;
  homeRuns: number;
  homeWickets: number;
  homeOvers: number;
  awayRuns: number;
  awayWickets: number;
  awayOvers: number;
  potmName: string;
  commentary: string[];
  homeBatting: BatterLine[];
  homeBowling: BowlerLine[];
  awayBatting: BatterLine[];
  awayBowling: BowlerLine[];
}

function getEffectiveXI(team: TeamDoc, squad: SoldPlayerDoc[]): SoldPlayerDoc[] {
  if (team.playingXiIds?.length) {
    const selected = team.playingXiIds
      .map((id) => squad.find((p) => p.playerId === id))
      .filter((p): p is SoldPlayerDoc => Boolean(p));
    if (selected.length >= 6) return selected;
  }
  return squad.slice(0, 11);
}

function simulateInnings(
  battingTeam: TeamDoc,
  battingSquad: SoldPlayerDoc[],
  bowlingSquad: SoldPlayerDoc[],
  target: number | null,
  commentary: string[]
) {
  const batters: SoldPlayerDoc[] = battingSquad.length
    ? [...battingSquad].sort((a, b) => b.ratingBatting - a.ratingBatting)
    : Array.from({ length: 11 }, (_, i) => ({
        playerId: `fill_${i}`,
        playerName: `${battingTeam.shortCode} Batter ${i + 1}`,
        role: i === 0 ? 'Wicketkeeper' : i > 6 ? 'Bowler' : 'Batter',
        isOverseas: false,
        ratingOverall: 72,
        ratingBatting: i > 6 ? 40 : 75,
        ratingBowling: i > 5 ? 74 : 25,
        ratingFielding: 72,
        teamId: battingTeam.teamId,
        teamName: battingTeam.name,
        priceLakhs: 100,
      }));

  const bowlers: SoldPlayerDoc[] = bowlingSquad.length
    ? [...bowlingSquad].sort((a, b) => b.ratingBowling - a.ratingBowling).slice(0, 5)
    : Array.from({ length: 5 }, (_, i) => ({
        playerId: `bfill_${i}`,
        playerName: `Bowler ${i + 1}`,
        role: 'Bowler',
        isOverseas: false,
        ratingOverall: 72,
        ratingBatting: 30,
        ratingBowling: 75,
        ratingFielding: 72,
        teamId: 'opp',
        teamName: 'Opp',
        priceLakhs: 100,
      }));

  const batLines: BatterLine[] = batters.map((p) => ({
    name: p.playerName,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    outText: 'dnb',
  }));

  const bowlLines: BowlerLine[] = bowlers.map((p) => ({
    name: p.playerName,
    overs: 0,
    runs: 0,
    wickets: 0,
  }));

  let runs = 0;
  let wickets = 0;
  let ballsBowled = 0;
  let striker = 0;
  let nonStriker = 1;
  let nextIdx = 2;

  batLines[striker].outText = 'not out';
  if (batLines[nonStriker]) batLines[nonStriker].outText = 'not out';

  for (let over = 0; over < 20; over++) {
    const bowlerIdx = over % bowlLines.length;
    const bowler = bowlers[bowlerIdx];
    const bLine = bowlLines[bowlerIdx];
    let overRuns = 0;
    let overWickets = 0;

    for (let ball = 0; ball < 6; ball++) {
      if (wickets >= batters.length - 1 || wickets >= 10) break;
      if (target !== null && runs > target) break;

      ballsBowled++;
      const curBat = batters[striker];
      const curLine = batLines[striker];
      curLine.balls++;

      const batEdge = (curBat.ratingBatting - bowler.ratingBowling) / 100;
      const wicketProb = Math.max(0.025, Math.min(0.11, 0.055 - batEdge * 0.04));
      const sixProb = Math.max(0.03, Math.min(0.14, 0.065 + batEdge * 0.05));
      const fourProb = Math.max(0.06, Math.min(0.2, 0.11 + batEdge * 0.06));
      const roll = Math.random();

      if (roll < wicketProb) {
        wickets++;
        overWickets++;
        bLine.wickets++;
        curLine.outText = `b ${bowler.playerName}`;
        if (nextIdx < batters.length) {
          striker = nextIdx++;
          batLines[striker].outText = 'not out';
        }
      } else if (roll < wicketProb + sixProb) {
        runs += 6;
        overRuns += 6;
        curLine.runs += 6;
        curLine.sixes++;
        bLine.runs += 6;
      } else if (roll < wicketProb + sixProb + fourProb) {
        runs += 4;
        overRuns += 4;
        curLine.runs += 4;
        curLine.fours++;
        bLine.runs += 4;
      } else {
        const singles = Math.random() < 0.25 ? 0 : Math.random() < 0.72 ? 1 : 2;
        runs += singles;
        overRuns += singles;
        curLine.runs += singles;
        bLine.runs += singles;
        if (singles % 2 === 1) {
          [striker, nonStriker] = [nonStriker, striker];
        }
      }
    }

    bLine.overs = Math.round((bLine.overs + (ballsBowled % 6 === 0 ? 1 : 0.6)) * 10) / 10;
    if (over === 0 || over === 5 || over === 9 || over === 14 || over === 17 || over === 19 || overWickets > 0) {
      commentary.push(
        `Ov ${over + 1} (${battingTeam.shortCode}): ${overRuns} runs${overWickets ? `, ${overWickets} wkt` : ''} · ${bowler.playerName} · Score ${runs}/${wickets}`
      );
    }

    if (wickets >= batters.length - 1 || wickets >= 10) break;
    if (target !== null && runs > target) break;
    [striker, nonStriker] = [nonStriker, striker];
  }

  const oversCompleted = Math.floor(ballsBowled / 6) + (ballsBowled % 6) / 10;
  return {
    runs,
    wickets,
    overs: Number(oversCompleted.toFixed(1)),
    batLines: batLines.filter((b) => b.outText !== 'dnb' || b.balls > 0).slice(0, 11),
    bowlLines: bowlLines.slice(0, 6),
  };
}

export function simulateT20Match(
  homeTeam: TeamDoc,
  homeSquad: SoldPlayerDoc[],
  awayTeam: TeamDoc,
  awaySquad: SoldPlayerDoc[]
): SimulatedResult {
  const homeXI = getEffectiveXI(homeTeam, homeSquad);
  const awayXI = getEffectiveXI(awayTeam, awaySquad);
  const commentary: string[] = [];

  const homeWinsToss = Math.random() < 0.5;
  const tossWinner = homeWinsToss ? homeTeam : awayTeam;
  const batsFirst = Math.random() < 0.55;
  const firstTeam = batsFirst ? tossWinner : homeWinsToss ? awayTeam : homeTeam;
  const secondTeam = firstTeam.teamId === homeTeam.teamId ? awayTeam : homeTeam;
  const firstXI = firstTeam.teamId === homeTeam.teamId ? homeXI : awayXI;
  const secondXI = secondTeam.teamId === homeTeam.teamId ? homeXI : awayXI;

  const tossSummary = `${tossWinner.name} won the toss and elected to ${batsFirst ? 'bat' : 'bowl'} first (Simulated).`;
  commentary.push(tossSummary);

  const inn1 = simulateInnings(firstTeam, firstXI, secondXI, null, commentary);
  commentary.push(`Innings Break: ${firstTeam.shortCode} posted ${inn1.runs}/${inn1.wickets} (${inn1.overs} ov). Target ${inn1.runs + 1}.`);
  const inn2 = simulateInnings(secondTeam, secondXI, firstXI, inn1.runs, commentary);

  const homeIsFirst = firstTeam.teamId === homeTeam.teamId;
  const homeRuns = homeIsFirst ? inn1.runs : inn2.runs;
  const homeWickets = homeIsFirst ? inn1.wickets : inn2.wickets;
  const homeOvers = homeIsFirst ? inn1.overs : inn2.overs;
  const awayRuns = homeIsFirst ? inn2.runs : inn1.runs;
  const awayWickets = homeIsFirst ? inn2.wickets : inn1.wickets;
  const awayOvers = homeIsFirst ? inn2.overs : inn1.overs;

  let winnerTeamId = homeTeam.teamId;
  let winnerTeamName = homeTeam.name;
  let resultSummary = '';

  if (homeRuns > awayRuns) {
    winnerTeamId = homeTeam.teamId;
    winnerTeamName = homeTeam.name;
    resultSummary = homeIsFirst
      ? `${homeTeam.name} won by ${homeRuns - awayRuns} runs`
      : `${homeTeam.name} won by ${Math.max(1, 10 - homeWickets)} wickets`;
  } else if (awayRuns > homeRuns) {
    winnerTeamId = awayTeam.teamId;
    winnerTeamName = awayTeam.name;
    resultSummary = !homeIsFirst
      ? `${awayTeam.name} won by ${awayRuns - homeRuns} runs`
      : `${awayTeam.name} won by ${Math.max(1, 10 - awayWickets)} wickets`;
  } else {
    // Super over tie-breaker favoring stronger average rating
    const homeAvg = homeXI.reduce((a, b) => a + b.ratingOverall, 0) / Math.max(1, homeXI.length);
    const awayAvg = awayXI.reduce((a, b) => a + b.ratingOverall, 0) / Math.max(1, awayXI.length);
    winnerTeamId = homeAvg >= awayAvg ? homeTeam.teamId : awayTeam.teamId;
    winnerTeamName = homeAvg >= awayAvg ? homeTeam.name : awayTeam.name;
    resultSummary = `${winnerTeamName} won via Simulated Super Over!`;
  }
  commentary.push(`Result: ${resultSummary}`);

  // Pick Player of the Match
  const allBat = [...inn1.batLines, ...inn2.batLines];
  const allBowl = [...inn1.bowlLines, ...inn2.bowlLines];
  const scores = new Map<string, number>();
  allBat.forEach((b) => scores.set(b.name, (scores.get(b.name) || 0) + b.runs));
  allBowl.forEach((bw) => scores.set(bw.name, (scores.get(bw.name) || 0) + bw.wickets * 24));
  let potmName = allBat[0]?.name || 'Team Effort';
  let topScore = -1;
  scores.forEach((val, name) => {
    if (val > topScore) {
      topScore = val;
      potmName = name;
    }
  });

  return {
    tossSummary,
    resultSummary,
    winnerTeamId,
    winnerTeamName,
    homeRuns,
    homeWickets,
    homeOvers,
    awayRuns,
    awayWickets,
    awayOvers,
    potmName,
    commentary: commentary.slice(0, 40),
    homeBatting: homeIsFirst ? inn1.batLines : inn2.batLines,
    homeBowling: homeIsFirst ? inn2.bowlLines : inn1.bowlLines,
    awayBatting: homeIsFirst ? inn2.batLines : inn1.batLines,
    awayBowling: homeIsFirst ? inn1.bowlLines : inn2.bowlLines,
  };
}
