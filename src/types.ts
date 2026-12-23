export type ThemeId = 'royal-gold' | 'neon-cricket' | 'purple-elite' | 'stadium-blue';
export type ColorMode = 'dark' | 'light';
export type PlayerRole = 'Batter' | 'Bowler' | 'All-Rounder' | 'Wicketkeeper';
export type RoomStatus = 'lobby' | 'live' | 'paused' | 'sold' | 'unsold' | 'voting' | 'completed';

export type PageId =
  | 'home'
  | 'login'
  | 'create-room'
  | 'waiting-room'
  | 'register-team'
  | 'auction'
  | 'players'
  | 'ai-assistant'
  | 'my-team'
  | 'playing-xi'
  | 'comparison'
  | 'voting'
  | 'simulator'
  | 'fixtures'
  | 'points-table'
  | 'leaderboard'
  | 'hall-of-fame'
  | 'admin'
  | 'settings';

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  photoUrl?: string;
  theme: ThemeId;
  colorMode: ColorMode;
  soundEnabled: boolean;
  activeRoomId?: string;
  wishlistIds?: string[];
  updatedAt?: unknown;
}

export interface PlayerRecord {
  id: string;
  fullName: string;
  country: string;
  age?: number;
  role: PlayerRole;
  battingStyle?: string;
  bowlingStyle?: string;
  isOverseas: boolean;
  photoUrl?: string;
  ratingOverall: number;
  ratingBatting: number;
  ratingBowling: number;
  ratingFielding: number;
  basePriceLakhs: number;
  statsSummary?: string;
  isSampleRating?: boolean;
  isCustom?: boolean;
  createdBy: string;
  updatedAt?: unknown;
}

export interface RoomDoc {
  code: string;
  name: string;
  adminUid: string;
  adminName: string;
  adminOwnsTeam?: boolean;
  status: RoomStatus;
  maxTeams: number;
  budgetPerTeamLakhs: number;
  maxSquadSize: number;
  minSquadSize: number;
  maxOverseas: number;
  minWicketkeepers: number;
  defaultIncrementLakhs: number;
  timerSeconds: number;
  allowStartBeforeFull?: boolean;
  currentPlayerId?: string;
  currentPlayerName?: string;
  currentPlayerRole?: string;
  currentPlayerCountry?: string;
  currentPlayerIsOverseas?: boolean;
  currentPlayerPhoto?: string;
  currentPlayerRating?: number;
  currentBasePriceLakhs?: number;
  currentBidLakhs?: number;
  currentBidderTeamId?: string;
  currentBidderName?: string;
  bidCount?: number;
  timerEndsAtMs?: number;
  isUnsoldRound?: boolean;
  lastResultText?: string;
  votingOpen?: boolean;
  votingClosed?: boolean;
  championTeamId?: string;
  championName?: string;
  fplLogoUrl?: string;
  unsoldPlayerIds?: string[];
  soldPlayerIds?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamDoc {
  teamId: string;
  roomId: string;
  ownerUid: string;
  ownerName: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  logoData?: string;
  isReady?: boolean;
  isApproved?: boolean;
  isOnline?: boolean;
  lastSeenMs?: number;
  budgetRemainingLakhs: number;
  budgetSpentLakhs: number;
  squadCount: number;
  overseasCount: number;
  wkCount: number;
  batCount?: number;
  bowlCount?: number;
  arCount?: number;
  playingXiIds?: string[];
  captainId?: string;
  viceCaptainId?: string;
  wicketkeeperId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BidDoc {
  id: string;
  playerId: string;
  playerName?: string;
  teamId: string;
  teamName: string;
  bidderUid: string;
  amountLakhs: number;
  createdAt?: unknown;
}

export interface SoldPlayerDoc {
  playerId: string;
  playerName: string;
  country?: string;
  role: PlayerRole;
  battingStyle?: string;
  bowlingStyle?: string;
  isOverseas: boolean;
  photoUrl?: string;
  ratingOverall: number;
  ratingBatting: number;
  ratingBowling: number;
  ratingFielding: number;
  teamId: string;
  teamName: string;
  priceLakhs: number;
  soldAt?: unknown;
}

export interface AuctionHistoryDoc {
  id: string;
  playerId: string;
  playerName: string;
  role?: string;
  status: 'SOLD' | 'UNSOLD';
  priceLakhs: number;
  teamId?: string;
  teamName?: string;
  isUnsoldRound?: boolean;
  createdAt?: unknown;
}

export interface VoteDoc {
  voterUid: string;
  voterTeamId: string;
  votedTeamId: string;
  createdAt?: unknown;
}

export interface ChatDoc {
  id: string;
  senderUid: string;
  senderName: string;
  teamName?: string;
  teamColor?: string;
  message: string;
  createdAt?: unknown;
}

export interface TradeDoc {
  id: string;
  fromTeamId: string;
  fromTeamName?: string;
  toTeamId: string;
  toTeamName?: string;
  offeredPlayerId: string;
  offeredPlayerName: string;
  requestedPlayerId: string;
  requestedPlayerName: string;
  cashAdjustmentLakhs: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  proposerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BatterLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  outText: string;
}

export interface BowlerLine {
  name: string;
  overs: number;
  runs: number;
  wickets: number;
}

export interface MatchDoc {
  id: string;
  matchNumber: number;
  stage: 'League' | 'Final';
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  status: 'scheduled' | 'completed';
  winnerTeamId?: string;
  winnerTeamName?: string;
  tossSummary?: string;
  resultSummary?: string;
  homeRuns?: number;
  homeWickets?: number;
  homeOvers?: number;
  awayRuns?: number;
  awayWickets?: number;
  awayOvers?: number;
  potmName?: string;
  commentary?: string[];
  homeBatting?: BatterLine[];
  homeBowling?: BowlerLine[];
  awayBatting?: BatterLine[];
  awayBowling?: BowlerLine[];
  createdBy: string;
  updatedAt?: unknown;
}

export interface NotificationDoc {
  id: string;
  type: 'bid' | 'sold' | 'unsold' | 'join' | 'system' | 'vote' | 'trade';
  title: string;
  body: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface HallOfFameDoc {
  id: string;
  season: string;
  roomCode: string;
  championTeamName: string;
  ownerName: string;
  combinedScore: number;
  budgetSpentLakhs?: number;
  highlightPlayer?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface TeamRatingBreakdown {
  teamId: string;
  teamName: string;
  battingScore: number; // out of 30
  bowlingScore: number; // out of 30
  allRounderScore: number; // out of 20
  wicketkeeperScore: number; // out of 10
  balanceScore: number; // out of 10
  overallScore: number; // out of 100
  avgOverall: number;
  squadCount: number;
  overseasCount: number;
  indianCount: number;
  batCount: number;
  bowlCount: number;
  arCount: number;
  wkCount: number;
  reasons: string[];
}

export const GENERATED_ASSETS = {
  logo: '/src/assets/images/fpl_emblem_logo_1798018970095.jpg',
  heroStadium: '/src/assets/images/hero_cricket_stadium_1798018970702.jpg',
  auctionStage: '/src/assets/images/auction_stage_backdrop_1798018969700.jpg',
  trophyPoster: '/src/assets/images/tournament_poster_1798018972396.jpg',
} as const;
