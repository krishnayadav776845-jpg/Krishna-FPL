import type { SoldPlayerDoc, TeamDoc, TeamRatingBreakdown } from '../types';

/**
 * Transparent 100-point FPL team strength scoring formula (non-official fantasy ratings):
 * - Batting strength:     30 points (top 7 batting ratings + batter depth)
 * - Bowling strength:     30 points (top 5 bowling ratings + bowler depth)
 * - All-rounders:         20 points (all-rounder count + avg rating)
 * - Wicketkeeper:         10 points (WK presence + quality)
 * - Team balance:         10 points (squad size, Indian/OS ratio, role coverage)
 */
export function calculateTeamRating(
  team: TeamDoc,
  squad: SoldPlayerDoc[],
  minSquad = 11,
  maxOverseas = 4
): TeamRatingBreakdown {
  const batters = squad.filter((p) => p.role === 'Batter');
  const bowlers = squad.filter((p) => p.role === 'Bowler');
  const allRounders = squad.filter((p) => p.role === 'All-Rounder');
  const keepers = squad.filter((p) => p.role === 'Wicketkeeper');
  const overseasCount = squad.filter((p) => p.isOverseas).length;
  const indianCount = squad.length - overseasCount;

  const avg = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0);

  // Batting (30)
  const topBatRatings = [...squad]
    .map((p) => p.ratingBatting)
    .sort((a, b) => b - a)
    .slice(0, 7);
  const batAvg = avg(topBatRatings);
  const batDepthFactor = Math.min(1, topBatRatings.length / 6);
  const battingScore = squad.length
    ? Math.min(30, Number(((batAvg / 100) * 26 * batDepthFactor + Math.min(4, batters.length + keepers.length * 0.5)).toFixed(1)))
    : 0;

  // Bowling (30)
  const topBowlRatings = [...squad]
    .map((p) => p.ratingBowling)
    .sort((a, b) => b - a)
    .slice(0, 5);
  const bowlAvg = avg(topBowlRatings);
  const bowlDepthFactor = Math.min(1, topBowlRatings.length / 5);
  const bowlingScore = squad.length
    ? Math.min(30, Number(((bowlAvg / 100) * 25 * bowlDepthFactor + Math.min(5, (bowlers.length + allRounders.length * 0.7))).toFixed(1)))
    : 0;

  // All-rounders (20)
  const arAvg = avg(allRounders.map((p) => p.ratingOverall));
  const arCountBonus = Math.min(1, allRounders.length / 3);
  const allRounderScore = allRounders.length
    ? Math.min(20, Number((((arAvg / 100) * 14 + 6) * arCountBonus).toFixed(1)))
    : 0;

  // Wicketkeeper (10)
  const bestWk = keepers.length ? Math.max(...keepers.map((p) => (p.ratingBatting + p.ratingFielding) / 2)) : 0;
  const wicketkeeperScore = keepers.length
    ? Math.min(10, Number((4 + (bestWk / 100) * 6).toFixed(1)))
    : 0;

  // Team balance (10)
  let balanceScore = 0;
  if (squad.length >= minSquad) balanceScore += 4;
  else balanceScore += Math.round((squad.length / minSquad) * 4 * 10) / 10;

  if (overseasCount <= maxOverseas) balanceScore += 2;
  if (batters.length >= 3) balanceScore += 1.5;
  if (bowlers.length >= 3) balanceScore += 1.5;
  if (keepers.length >= 1) balanceScore += 1;
  balanceScore = Math.min(10, Number(balanceScore.toFixed(1)));

  const overallScore = Number(
    (battingScore + bowlingScore + allRounderScore + wicketkeeperScore + balanceScore).toFixed(1)
  );
  const avgOverall = Number(avg(squad.map((p) => p.ratingOverall)).toFixed(1));

  const reasons: string[] = [];
  if (squad.length === 0) {
    reasons.push('No players purchased yet.');
  } else {
    if (battingScore >= 24) reasons.push('High-impact top-order batting core.');
    else if (battingScore < 16) reasons.push('Needs stronger frontline batters.');

    if (bowlingScore >= 23) reasons.push('Strong wicket-taking bowling attack.');
    else if (bowlingScore < 15) reasons.push('Needs extra frontline bowling depth.');

    if (allRounders.length >= 2) reasons.push(`Flexible lineup with ${allRounders.length} all-rounders.`);
    else reasons.push('Limited all-rounder options reduce bowling flexibility.');

    if (keepers.length === 0) reasons.push('Missing a specialist wicketkeeper (-10 pts).');
    if (overseasCount > maxOverseas) reasons.push(`Exceeds overseas cap (${overseasCount}/${maxOverseas}).`);
    if (squad.length < minSquad) reasons.push(`Squad incomplete (${squad.length}/${minSquad} minimum).`);
  }

  return {
    teamId: team.teamId,
    teamName: team.name,
    battingScore,
    bowlingScore,
    allRounderScore,
    wicketkeeperScore,
    balanceScore,
    overallScore,
    avgOverall,
    squadCount: squad.length,
    overseasCount,
    indianCount,
    batCount: batters.length,
    bowlCount: bowlers.length,
    arCount: allRounders.length,
    wkCount: keepers.length,
    reasons,
  };
}
