import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SAMPLE_PLAYERS } from '../data/samplePlayers';
import type {
  HallOfFameDoc,
  MatchDoc,
  PlayerRecord,
  RoomDoc,
  SoldPlayerDoc,
  TeamDoc,
  ThemeId,
  ColorMode,
  TradeDoc,
} from '../types';
import { formatLakhs, sanitizeId, sanitizeRoomCode } from '../utils/format';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in with Google first.');
  return uid;
}

function makeShortId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ---- User Profile & Split PII ----
export async function upsertUserProfile(params: {
  uid: string;
  displayName: string;
  photoUrl?: string;
  email?: string;
  theme?: ThemeId;
  colorMode?: ColorMode;
  soundEnabled?: boolean;
  activeRoomId?: string;
  wishlistIds?: string[];
}) {
  const pubPath = `users/${params.uid}`;
  const privPath = `users/${params.uid}/private/info`;
  try {
    const pubRef = doc(db, 'users', params.uid);
    const existing = await getDoc(pubRef);
    const existingData = existing.exists() ? existing.data() : {};

    await setDoc(pubRef, {
      uid: params.uid,
      displayName: (params.displayName || existingData.displayName || 'FPL Owner').slice(0, 80),
      photoUrl: (params.photoUrl ?? existingData.photoUrl ?? '').slice(0, 600),
      theme: params.theme ?? existingData.theme ?? 'royal-gold',
      colorMode: params.colorMode ?? existingData.colorMode ?? 'dark',
      soundEnabled: params.soundEnabled ?? existingData.soundEnabled ?? true,
      activeRoomId: params.activeRoomId ?? existingData.activeRoomId ?? '',
      wishlistIds: (params.wishlistIds ?? existingData.wishlistIds ?? []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });

    if (params.email) {
      await setDoc(doc(db, 'users', params.uid, 'private', 'info'), {
        uid: params.uid,
        email: params.email.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${pubPath} / ${privPath}`);
  }
}

// ---- Rooms ----
export async function createAuctionRoom(input: {
  code: string;
  name: string;
  adminOwnsTeam: boolean;
  maxTeams: number;
  budgetPerTeamLakhs: number;
  maxSquadSize: number;
  minSquadSize: number;
  maxOverseas: number;
  minWicketkeepers: number;
  defaultIncrementLakhs: number;
  timerSeconds: number;
}): Promise<string> {
  const uid = requireUid();
  const code = sanitizeRoomCode(input.code);
  if (code.length < 3) throw new Error('Room code must be at least 3 characters.');

  const roomRef = doc(db, 'rooms', code);
  try {
    const existsSnap = await getDoc(roomRef);
    if (existsSnap.exists()) {
      throw new Error(`Room code ${code} already exists. Pick another code or join it.`);
    }
    await setDoc(roomRef, {
      code,
      name: input.name.trim().slice(0, 80) || 'FPL Season 2027',
      adminUid: uid,
      adminName: (auth.currentUser?.displayName || 'Auctioneer').slice(0, 80),
      adminOwnsTeam: input.adminOwnsTeam,
      status: 'lobby',
      maxTeams: Math.max(2, Math.min(6, Number(input.maxTeams) || 6)),
      budgetPerTeamLakhs: Math.max(1000, Math.min(100000, Number(input.budgetPerTeamLakhs) || 10000)),
      maxSquadSize: Math.max(5, Math.min(25, Number(input.maxSquadSize) || 15)),
      minSquadSize: Math.max(1, Math.min(Number(input.maxSquadSize) || 15, Number(input.minSquadSize) || 11)),
      maxOverseas: Math.max(0, Math.min(11, Number(input.maxOverseas) || 4)),
      minWicketkeepers: Math.max(0, Math.min(5, Number(input.minWicketkeepers) || 1)),
      defaultIncrementLakhs: Math.max(5, Math.min(500, Number(input.defaultIncrementLakhs) || 25)),
      timerSeconds: Math.max(5, Math.min(120, Number(input.timerSeconds) || 20)),
      allowStartBeforeFull: true,
      bidCount: 0,
      unsoldPlayerIds: [],
      soldPlayerIds: [],
      votingOpen: false,
      votingClosed: false,
      isUnsoldRound: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error;
    handleFirestoreError(error, OperationType.CREATE, `rooms/${code}`);
  }
}

export async function verifyRoomExists(roomCode: string): Promise<RoomDoc | null> {
  const code = sanitizeRoomCode(roomCode);
  if (code.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', code));
    return snap.exists() ? (snap.data() as RoomDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${code}`);
  }
}

export async function updateRoomFields(roomId: string, fields: Partial<RoomDoc>) {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function pushNotification(
  roomId: string,
  type: 'bid' | 'sold' | 'unsold' | 'join' | 'system' | 'vote' | 'trade',
  title: string,
  body: string
) {
  const uid = requireUid();
  const notifId = makeShortId('ntf');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'notifications', notifId), {
      type,
      title: title.slice(0, 80),
      body: body.slice(0, 200),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal notification failure
  }
}

// ---- Teams ----
export async function registerTeamInRoom(
  room: RoomDoc,
  input: {
    name: string;
    shortCode: string;
    primaryColor: string;
    secondaryColor: string;
    logoData?: string;
    ownerName: string;
  }
): Promise<string> {
  const uid = requireUid();
  const teamId = `team_${uid.slice(0, 24)}`;
  const teamRef = doc(db, 'rooms', room.code, 'teams', teamId);
  try {
    const existing = await getDoc(teamRef);
    if (existing.exists()) {
      await updateDoc(teamRef, {
        name: input.name.trim().slice(0, 60),
        shortCode: input.shortCode.trim().toUpperCase().slice(0, 5),
        primaryColor: input.primaryColor.slice(0, 16),
        secondaryColor: input.secondaryColor.slice(0, 16),
        logoData: (input.logoData || '').slice(0, 145000),
        ownerName: input.ownerName.trim().slice(0, 80),
        isOnline: true,
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      return teamId;
    }

    const teamsSnap = await getDocs(query(collection(db, 'rooms', room.code, 'teams'), limit(10)));
    if (teamsSnap.size >= room.maxTeams) {
      throw new Error(`This room already has all ${room.maxTeams} team-owner slots filled.`);
    }

    await setDoc(teamRef, {
      teamId,
      roomId: room.code,
      ownerUid: uid,
      ownerName: input.ownerName.trim().slice(0, 80),
      name: input.name.trim().slice(0, 60),
      shortCode: input.shortCode.trim().toUpperCase().slice(0, 5),
      primaryColor: input.primaryColor.slice(0, 16),
      secondaryColor: input.secondaryColor.slice(0, 16),
      logoData: (input.logoData || '').slice(0, 145000),
      isReady: false,
      isApproved: true,
      isOnline: true,
      lastSeenMs: Date.now(),
      budgetRemainingLakhs: room.budgetPerTeamLakhs,
      budgetSpentLakhs: 0,
      squadCount: 0,
      overseasCount: 0,
      wkCount: 0,
      batCount: 0,
      bowlCount: 0,
      arCount: 0,
      playingXiIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await pushNotification(
      room.code,
      'join',
      'New Franchise Joined',
      `${input.ownerName} registered ${input.name} (${input.shortCode.toUpperCase()}).`
    );
    return teamId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('slots filled')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${room.code}/teams/${teamId}`);
  }
}

export async function updateTeamFields(roomId: string, teamId: string, fields: Partial<TeamDoc>) {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'teams', teamId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/teams/${teamId}`);
  }
}

// ---- Players Database ----
export async function fetchGlobalPlayers(): Promise<PlayerRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'players'), limit(120)));
    return snap.docs.map((d) => d.data() as PlayerRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'players');
  }
}

export async function fetchRoomCustomPlayers(roomId: string): Promise<PlayerRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'rooms', roomId, 'customPlayers'), limit(80)));
    return snap.docs.map((d) => ({ ...(d.data() as PlayerRecord), isCustom: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/customPlayers`);
  }
}

export async function seedSamplePlayers(roomId?: string, useCustom = false): Promise<number> {
  const uid = requireUid();
  try {
    const batch = writeBatch(db);
    SAMPLE_PLAYERS.forEach((p) => {
      const targetRef =
        useCustom && roomId
          ? doc(db, 'rooms', roomId, 'customPlayers', p.id)
          : doc(db, 'players', p.id);
      batch.set(targetRef, {
        ...p,
        createdBy: uid,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return SAMPLE_PLAYERS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, useCustom && roomId ? `rooms/${roomId}/customPlayers` : 'players');
  }
}

export async function savePlayer(
  player: Omit<PlayerRecord, 'createdBy' | 'updatedAt' | 'id'> & { id?: string },
  opts?: { roomId?: string; isCustom?: boolean }
) {
  const uid = requireUid();
  const id = player.id ? sanitizeId(player.id) : sanitizeId(player.fullName);
  const path = opts?.isCustom && opts.roomId ? `rooms/${opts.roomId}/customPlayers/${id}` : `players/${id}`;
  const ref =
    opts?.isCustom && opts.roomId
      ? doc(db, 'rooms', opts.roomId, 'customPlayers', id)
      : doc(db, 'players', id);

  try {
    await setDoc(ref, {
      id,
      fullName: player.fullName.trim().slice(0, 80),
      country: player.country.trim().slice(0, 50),
      ...(player.age ? { age: Math.max(14, Math.min(65, Number(player.age))) } : {}),
      role: player.role,
      battingStyle: (player.battingStyle || '').slice(0, 40),
      bowlingStyle: (player.bowlingStyle || '').slice(0, 60),
      isOverseas: Boolean(player.isOverseas),
      photoUrl: (player.photoUrl || '').slice(0, 145000),
      ratingOverall: Math.max(1, Math.min(100, Math.round(Number(player.ratingOverall) || 75))),
      ratingBatting: Math.max(1, Math.min(100, Math.round(Number(player.ratingBatting) || 70))),
      ratingBowling: Math.max(1, Math.min(100, Math.round(Number(player.ratingBowling) || 50))),
      ratingFielding: Math.max(1, Math.min(100, Math.round(Number(player.ratingFielding) || 70))),
      basePriceLakhs: Math.max(10, Math.min(5000, Math.round(Number(player.basePriceLakhs) || 100))),
      statsSummary: (player.statsSummary || '').slice(0, 400),
      isSampleRating: player.isSampleRating ?? true,
      createdBy: uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePlayer(playerId: string, opts?: { roomId?: string; isCustom?: boolean }) {
  const ref =
    opts?.isCustom && opts.roomId
      ? doc(db, 'rooms', opts.roomId, 'customPlayers', playerId)
      : doc(db, 'players', playerId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, ref.path);
  }
}

// ---- Live Auction Control & Atomic Transactions ----
export async function putPlayerOnBlock(room: RoomDoc, player: PlayerRecord, isUnsoldRound = false) {
  const timerEndsAtMs = Date.now() + Math.max(8, room.timerSeconds || 20) * 1000;
  try {
    await updateDoc(doc(db, 'rooms', room.code), {
      status: 'live',
      currentPlayerId: player.id,
      currentPlayerName: player.fullName.slice(0, 80),
      currentPlayerRole: player.role,
      currentPlayerCountry: player.country.slice(0, 50),
      currentPlayerIsOverseas: Boolean(player.isOverseas),
      currentPlayerPhoto: (player.photoUrl || '').slice(0, 145000),
      currentPlayerRating: player.ratingOverall,
      currentBasePriceLakhs: player.basePriceLakhs,
      currentBidLakhs: 0,
      currentBidderTeamId: '',
      currentBidderName: '',
      bidCount: 0,
      timerEndsAtMs,
      isUnsoldRound,
      lastResultText: '',
      updatedAt: serverTimestamp(),
    });
    await pushNotification(
      room.code,
      'system',
      isUnsoldRound ? 'Unsold Round Live' : 'Now on the Auction Block',
      `${player.fullName} (${player.role}) · Base ${formatLakhs(player.basePriceLakhs)}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${room.code}`);
  }
}

export async function placeLiveBid(roomId: string, teamId: string, amountLakhs: number) {
  const uid = requireUid();
  const roomRef = doc(db, 'rooms', roomId);
  const teamRef = doc(db, 'rooms', roomId, 'teams', teamId);
  const bidId = makeShortId('bid');
  const bidRef = doc(db, 'rooms', roomId, 'bids', bidId);

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, teamSnap] = await Promise.all([tx.get(roomRef), tx.get(teamRef)]);
      if (!roomSnap.exists()) throw new Error('Auction room not found.');
      if (!teamSnap.exists()) throw new Error('Your team is not registered in this room.');

      const room = roomSnap.data() as RoomDoc;
      const team = teamSnap.data() as TeamDoc;

      if (room.status !== 'live') throw new Error('Bidding is currently paused or closed.');
      if (!room.currentPlayerId) throw new Error('No player is currently on the block.');
      if (team.ownerUid !== uid) throw new Error('You can only bid for your own franchise.');
      if (team.squadCount >= room.maxSquadSize) throw new Error(`Squad full (${room.maxSquadSize} max).`);
      if (room.currentPlayerIsOverseas && team.overseasCount >= room.maxOverseas) {
        throw new Error(`Overseas cap reached (${room.maxOverseas} max).`);
      }

      const roundedBid = Math.round(amountLakhs);
      const minRequired =
        (room.currentBidLakhs || 0) === 0
          ? room.currentBasePriceLakhs || 25
          : (room.currentBidLakhs || 0) + (room.defaultIncrementLakhs || 25);

      if (roundedBid < minRequired) {
        throw new Error(`Bid must be at least ${formatLakhs(minRequired)}.`);
      }
      if (team.budgetRemainingLakhs < roundedBid) {
        throw new Error(`Insufficient wallet (${formatLakhs(team.budgetRemainingLakhs)} left).`);
      }

      const nextTimer = Math.max(room.timerEndsAtMs || 0, Date.now() + 12000);

      tx.update(roomRef, {
        currentBidLakhs: roundedBid,
        currentBidderTeamId: team.teamId,
        currentBidderName: team.name.slice(0, 80),
        bidCount: (room.bidCount || 0) + 1,
        timerEndsAtMs: nextTimer,
        updatedAt: serverTimestamp(),
      });

      tx.set(bidRef, {
        playerId: room.currentPlayerId,
        playerName: (room.currentPlayerName || '').slice(0, 80),
        teamId: team.teamId,
        teamName: team.name.slice(0, 60),
        bidderUid: uid,
        amountLakhs: roundedBid,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/bids`);
  }
}

export async function settleCurrentPlayerSold(roomId: string, player: PlayerRecord) {
  const roomRef = doc(db, 'rooms', roomId);
  const soldRef = doc(db, 'rooms', roomId, 'soldPlayers', player.id);
  const historyRef = doc(db, 'rooms', roomId, 'auctionHistory', makeShortId('hst'));

  try {
    let resultMsg = '';
    await runTransaction(db, async (tx) => {
      const [roomSnap, soldSnap] = await Promise.all([tx.get(roomRef), tx.get(soldRef)]);
      if (!roomSnap.exists()) throw new Error('Room not found.');
      if (soldSnap.exists()) throw new Error('This player has already been sold.');

      const room = roomSnap.data() as RoomDoc;
      if (!room.currentBidderTeamId || !room.currentBidLakhs) {
        throw new Error('No bids placed yet. Mark player UNSOLD instead.');
      }

      const teamRef = doc(db, 'rooms', roomId, 'teams', room.currentBidderTeamId);
      const teamSnap = await tx.get(teamRef);
      if (!teamSnap.exists()) throw new Error('Winning team record missing.');
      const team = teamSnap.data() as TeamDoc;

      if (team.budgetRemainingLakhs < room.currentBidLakhs) {
        throw new Error('Winning team no longer has enough budget.');
      }

      const newRemaining = team.budgetRemainingLakhs - room.currentBidLakhs;
      const newSpent = team.budgetSpentLakhs + room.currentBidLakhs;
      const soldIds = Array.from(new Set([...(room.soldPlayerIds || []), player.id])).slice(0, 120);
      const unsoldIds = (room.unsoldPlayerIds || []).filter((id) => id !== player.id);

      tx.update(teamRef, {
        budgetRemainingLakhs: newRemaining,
        budgetSpentLakhs: newSpent,
        squadCount: team.squadCount + 1,
        overseasCount: team.overseasCount + (player.isOverseas ? 1 : 0),
        wkCount: team.wkCount + (player.role === 'Wicketkeeper' ? 1 : 0),
        batCount: (team.batCount || 0) + (player.role === 'Batter' ? 1 : 0),
        bowlCount: (team.bowlCount || 0) + (player.role === 'Bowler' ? 1 : 0),
        arCount: (team.arCount || 0) + (player.role === 'All-Rounder' ? 1 : 0),
        updatedAt: serverTimestamp(),
      });

      tx.set(soldRef, {
        playerId: player.id,
        playerName: player.fullName.slice(0, 80),
        country: player.country.slice(0, 50),
        role: player.role,
        battingStyle: (player.battingStyle || '').slice(0, 40),
        bowlingStyle: (player.bowlingStyle || '').slice(0, 60),
        isOverseas: Boolean(player.isOverseas),
        photoUrl: (player.photoUrl || '').slice(0, 145000),
        ratingOverall: player.ratingOverall,
        ratingBatting: player.ratingBatting,
        ratingBowling: player.ratingBowling,
        ratingFielding: player.ratingFielding,
        teamId: team.teamId,
        teamName: team.name.slice(0, 60),
        priceLakhs: room.currentBidLakhs,
        soldAt: serverTimestamp(),
      });

      tx.set(historyRef, {
        playerId: player.id,
        playerName: player.fullName.slice(0, 80),
        role: player.role,
        status: 'SOLD',
        priceLakhs: room.currentBidLakhs,
        teamId: team.teamId,
        teamName: team.name.slice(0, 60),
        isUnsoldRound: Boolean(room.isUnsoldRound),
        createdAt: serverTimestamp(),
      });

      resultMsg = `SOLD to ${team.name} for ${formatLakhs(room.currentBidLakhs)}`;
      tx.update(roomRef, {
        status: 'sold',
        timerEndsAtMs: 0,
        lastResultText: resultMsg.slice(0, 200),
        soldPlayerIds: soldIds,
        unsoldPlayerIds: unsoldIds,
        updatedAt: serverTimestamp(),
      });
    });

    await pushNotification(roomId, 'sold', `${player.fullName} SOLD`, resultMsg);
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/soldPlayers/${player.id}`);
  }
}

export async function markCurrentPlayerUnsold(roomId: string, player: PlayerRecord) {
  const roomRef = doc(db, 'rooms', roomId);
  const historyRef = doc(db, 'rooms', roomId, 'auctionHistory', makeShortId('hst'));
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found.');
      const room = snap.data() as RoomDoc;
      const unsoldIds = Array.from(new Set([...(room.unsoldPlayerIds || []), player.id])).slice(0, 100);

      tx.set(historyRef, {
        playerId: player.id,
        playerName: player.fullName.slice(0, 80),
        role: player.role,
        status: 'UNSOLD',
        priceLakhs: player.basePriceLakhs,
        isUnsoldRound: Boolean(room.isUnsoldRound),
        createdAt: serverTimestamp(),
      });

      tx.update(roomRef, {
        status: 'unsold',
        timerEndsAtMs: 0,
        currentBidderTeamId: '',
        currentBidderName: '',
        lastResultText: `${player.fullName} went UNSOLD`,
        unsoldPlayerIds: unsoldIds,
        updatedAt: serverTimestamp(),
      });
    });
    await pushNotification(roomId, 'unsold', `${player.fullName} UNSOLD`, 'Added to the unsold round pool.');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}`);
  }
}

// ---- Voting ----
export async function castVote(roomId: string, voterTeamId: string, votedTeamId: string) {
  const uid = requireUid();
  if (voterTeamId === votedTeamId) throw new Error('You cannot vote for your own team.');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'votes', uid), {
      voterUid: uid,
      voterTeamId,
      votedTeamId,
      createdAt: serverTimestamp(),
    });
    await pushNotification(roomId, 'vote', 'New Vote Cast', 'A franchise owner submitted their vote.');
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/votes/${uid}`);
  }
}

// ---- Live Chat ----
export async function sendChatMessage(
  roomId: string,
  senderName: string,
  message: string,
  team?: TeamDoc | null
) {
  const uid = requireUid();
  const clean = message.trim().slice(0, 300);
  if (!clean) return;
  try {
    await setDoc(doc(db, 'rooms', roomId, 'chats', makeShortId('msg')), {
      senderUid: uid,
      senderName: senderName.slice(0, 80),
      teamName: team?.name?.slice(0, 60) || '',
      teamColor: team?.primaryColor?.slice(0, 16) || '',
      message: clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/chats`);
  }
}

// ---- Trades ----
export async function proposeTrade(
  roomId: string,
  fromTeam: TeamDoc,
  toTeam: TeamDoc,
  offered: SoldPlayerDoc,
  requested: SoldPlayerDoc,
  cashAdjustmentLakhs: number
) {
  const uid = requireUid();
  const tradeId = makeShortId('trd');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'trades', tradeId), {
      fromTeamId: fromTeam.teamId,
      fromTeamName: fromTeam.name.slice(0, 60),
      toTeamId: toTeam.teamId,
      toTeamName: toTeam.name.slice(0, 60),
      offeredPlayerId: offered.playerId,
      offeredPlayerName: offered.playerName.slice(0, 80),
      requestedPlayerId: requested.playerId,
      requestedPlayerName: requested.playerName.slice(0, 80),
      cashAdjustmentLakhs: Math.max(-5000, Math.min(5000, Math.round(cashAdjustmentLakhs))),
      status: 'pending',
      proposerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await pushNotification(roomId, 'trade', 'Trade Proposal', `${fromTeam.shortCode} offered ${offered.playerName} to ${toTeam.shortCode} for ${requested.playerName}.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/trades/${tradeId}`);
  }
}

export async function respondToTrade(
  roomId: string,
  trade: TradeDoc,
  newStatus: 'accepted' | 'rejected' | 'cancelled',
  isAdmin: boolean
) {
  try {
    if (newStatus !== 'accepted' || !isAdmin) {
      await updateDoc(doc(db, 'rooms', roomId, 'trades', trade.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    // Admin finalizes accepted player swap atomically
    await runTransaction(db, async (tx) => {
      const tradeRef = doc(db, 'rooms', roomId, 'trades', trade.id);
      const offeredRef = doc(db, 'rooms', roomId, 'soldPlayers', trade.offeredPlayerId);
      const reqRef = doc(db, 'rooms', roomId, 'soldPlayers', trade.requestedPlayerId);
      const fromRef = doc(db, 'rooms', roomId, 'teams', trade.fromTeamId);
      const toRef = doc(db, 'rooms', roomId, 'teams', trade.toTeamId);

      const [tSnap, oSnap, rSnap, fSnap, toSnap] = await Promise.all([
        tx.get(tradeRef),
        tx.get(offeredRef),
        tx.get(reqRef),
        tx.get(fromRef),
        tx.get(toRef),
      ]);
      if (!tSnap.exists() || !oSnap.exists() || !rSnap.exists() || !fSnap.exists() || !toSnap.exists()) {
        throw new Error('Trade records no longer exist.');
      }

      const fromTeam = fSnap.data() as TeamDoc;
      const toTeam = toSnap.data() as TeamDoc;
      const offered = oSnap.data() as SoldPlayerDoc;
      const requested = rSnap.data() as SoldPlayerDoc;

      tx.update(offeredRef, {
        teamId: toTeam.teamId,
        teamName: toTeam.name.slice(0, 60),
        soldAt: serverTimestamp(),
      });
      tx.update(reqRef, {
        teamId: fromTeam.teamId,
        teamName: fromTeam.name.slice(0, 60),
        soldAt: serverTimestamp(),
      });

      const cash = trade.cashAdjustmentLakhs || 0;
      const newFromBudget = Math.max(0, fromTeam.budgetRemainingLakhs - cash);
      const newToBudget = Math.max(0, toTeam.budgetRemainingLakhs + cash);

      const roleDelta = (p: SoldPlayerDoc, sign: 1 | -1) => ({
        overseas: p.isOverseas ? sign : 0,
        wk: p.role === 'Wicketkeeper' ? sign : 0,
        bat: p.role === 'Batter' ? sign : 0,
        bowl: p.role === 'Bowler' ? sign : 0,
        ar: p.role === 'All-Rounder' ? sign : 0,
      });

      const dOff = roleDelta(offered, 1);
      const dReq = roleDelta(requested, 1);

      tx.update(fromRef, {
        budgetRemainingLakhs: newFromBudget,
        overseasCount: Math.max(0, fromTeam.overseasCount - dOff.overseas + dReq.overseas),
        wkCount: Math.max(0, fromTeam.wkCount - dOff.wk + dReq.wk),
        batCount: Math.max(0, (fromTeam.batCount || 0) - dOff.bat + dReq.bat),
        bowlCount: Math.max(0, (fromTeam.bowlCount || 0) - dOff.bowl + dReq.bowl),
        arCount: Math.max(0, (fromTeam.arCount || 0) - dOff.ar + dReq.ar),
        updatedAt: serverTimestamp(),
      });

      tx.update(toRef, {
        budgetRemainingLakhs: newToBudget,
        overseasCount: Math.max(0, toTeam.overseasCount - dReq.overseas + dOff.overseas),
        wkCount: Math.max(0, toTeam.wkCount - dReq.wk + dOff.wk),
        batCount: Math.max(0, (toTeam.batCount || 0) - dReq.bat + dOff.bat),
        bowlCount: Math.max(0, (toTeam.bowlCount || 0) - dReq.bowl + dOff.bowl),
        arCount: Math.max(0, (toTeam.arCount || 0) - dReq.ar + dOff.ar),
        updatedAt: serverTimestamp(),
      });

      tx.update(tradeRef, {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/trades/${trade.id}`);
  }
}

// ---- Matches & Fixtures ----
export async function generateRoundRobinFixtures(roomId: string, teams: TeamDoc[]) {
  const uid = requireUid();
  if (teams.length < 2) throw new Error('Need at least 2 teams to generate fixtures.');
  try {
    const batch = writeBatch(db);
    let num = 1;
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const matchId = `match_${num}`;
        batch.set(doc(db, 'rooms', roomId, 'matches', matchId), {
          matchNumber: num,
          stage: 'League',
          homeTeamId: teams[i].teamId,
          homeTeamName: teams[i].name.slice(0, 60),
          awayTeamId: teams[j].teamId,
          awayTeamName: teams[j].name.slice(0, 60),
          status: 'scheduled',
          createdBy: uid,
          updatedAt: serverTimestamp(),
        });
        num++;
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/matches`);
  }
}

export async function saveMatchResult(roomId: string, match: MatchDoc) {
  try {
    await setDoc(doc(db, 'rooms', roomId, 'matches', match.id), {
      ...match,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/matches/${match.id}`);
  }
}

// ---- Hall of Fame ----
export async function archiveChampionToHallOfFame(entry: Omit<HallOfFameDoc, 'id' | 'createdBy' | 'createdAt'>) {
  const uid = requireUid();
  const id = makeShortId('hof');
  try {
    await setDoc(doc(db, 'hallOfFame', id), {
      season: entry.season.slice(0, 40),
      roomCode: sanitizeRoomCode(entry.roomCode),
      championTeamName: entry.championTeamName.slice(0, 60),
      ownerName: entry.ownerName.slice(0, 80),
      combinedScore: Number(entry.combinedScore.toFixed(1)),
      budgetSpentLakhs: Math.round(entry.budgetSpentLakhs || 0),
      highlightPlayer: (entry.highlightPlayer || '').slice(0, 80),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `hallOfFame/${id}`);
  }
}
