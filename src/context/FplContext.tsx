import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { auth, db, GLOBAL_ADMIN_EMAIL, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  AuctionHistoryDoc,
  BidDoc,
  ChatDoc,
  ColorMode,
  HallOfFameDoc,
  MatchDoc,
  NotificationDoc,
  PageId,
  PlayerRecord,
  RoomDoc,
  SoldPlayerDoc,
  TeamDoc,
  ThemeId,
  TradeDoc,
  UserPublicProfile,
  VoteDoc,
} from '../types';
import { fetchGlobalPlayers, fetchRoomCustomPlayers, updateTeamFields, upsertUserProfile } from '../services/firestoreService';

interface Toast {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

interface FplContextValue {
  user: User | null;
  authReady: boolean;
  isGlobalAdmin: boolean;
  isRoomAdmin: boolean;
  profile: UserPublicProfile | null;
  theme: ThemeId;
  colorMode: ColorMode;
  soundEnabled: boolean;
  setTheme: (theme: ThemeId) => void;
  setColorMode: (mode: ColorMode) => void;
  setSoundEnabled: (enabled: boolean) => void;
  toggleWishlist: (playerId: string) => void;
  wishlistIds: string[];
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  activePage: PageId;
  navigate: (page: PageId) => void;
  activeRoomId: string;
  setActiveRoomId: (code: string) => void;

  room: RoomDoc | null;
  teams: TeamDoc[];
  myTeam: TeamDoc | null;
  bids: BidDoc[];
  soldPlayers: SoldPlayerDoc[];
  history: AuctionHistoryDoc[];
  votes: VoteDoc[];
  chats: ChatDoc[];
  trades: TradeDoc[];
  matches: MatchDoc[];
  notifications: NotificationDoc[];
  hallOfFame: HallOfFameDoc[];
  players: PlayerRecord[];
  reloadPlayers: () => Promise<void>;
  selectedPlayerId: string | null;
  setSelectedPlayerId: (id: string | null) => void;
  showToast: (message: string, kind?: Toast['kind']) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
}

const FplContext = createContext<FplContextValue | null>(null);

export const FplProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);

  const [theme, setThemeState] = useState<ThemeId>(() => (localStorage.getItem('fpl_theme') as ThemeId) || 'royal-gold');
  const [colorMode, setColorModeState] = useState<ColorMode>(() => (localStorage.getItem('fpl_color_mode') as ColorMode) || 'dark');
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => localStorage.getItem('fpl_sound') !== 'false');

  const [activePage, setActivePage] = useState<PageId>('home');
  const [activeRoomId, setActiveRoomIdState] = useState<string>(() => localStorage.getItem('fpl_room_id') || '');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [teams, setTeams] = useState<TeamDoc[]>([]);
  const [bids, setBids] = useState<BidDoc[]>([]);
  const [soldPlayers, setSoldPlayers] = useState<SoldPlayerDoc[]>([]);
  const [history, setHistory] = useState<AuctionHistoryDoc[]>([]);
  const [votes, setVotes] = useState<VoteDoc[]>([]);
  const [chats, setChats] = useState<ChatDoc[]>([]);
  const [trades, setTrades] = useState<TradeDoc[]>([]);
  const [matches, setMatches] = useState<MatchDoc[]>([]);
  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);
  const [hallOfFame, setHallOfFame] = useState<HallOfFameDoc[]>([]);
  const [globalPlayers, setGlobalPlayers] = useState<PlayerRecord[]>([]);
  const [customPlayers, setCustomPlayers] = useState<PlayerRecord[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (message: string, kind: Toast['kind'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  // Sync theme + dark mode to <html> element
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (colorMode === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('fpl_theme', theme);
    localStorage.setItem('fpl_color_mode', colorMode);
  }, [theme, colorMode]);

  useEffect(() => {
    localStorage.setItem('fpl_sound', String(soundEnabled));
  }, [soundEnabled]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void upsertUserProfile({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'FPL Owner',
          photoUrl: fbUser.photoURL || '',
          email: fbUser.email || '',
        }).catch(() => {});
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  // User public profile listener
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPublicProfile;
          setProfile(data);
          if (data.theme) setThemeState(data.theme);
          if (data.colorMode) setColorModeState(data.colorMode);
          if (typeof data.soundEnabled === 'boolean') setSoundEnabledState(data.soundEnabled);
        }
      },
      (error) => {
        console.warn('Profile read warning:', error);
      }
    );
    return unsub;
  }, [authReady, user]);

  // Load global players once (quota efficient)
  const reloadPlayers = async () => {
    if (!user) return;
    try {
      const [g, c] = await Promise.all([
        fetchGlobalPlayers(),
        activeRoomId ? fetchRoomCustomPlayers(activeRoomId) : Promise.resolve([]),
      ]);
      setGlobalPlayers(g);
      setCustomPlayers(c);
    } catch (error) {
      console.warn('Players load warning:', error);
    }
  };

  useEffect(() => {
    if (!authReady || !user) return;
    void reloadPlayers();
  }, [authReady, user, activeRoomId]);

  // Hall of Fame one-time listener
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = onSnapshot(
      query(collection(db, 'hallOfFame'), orderBy('combinedScore', 'desc'), limit(20)),
      (snap) => {
        setHallOfFame(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HallOfFameDoc, 'id'>) })));
      },
      () => {}
    );
    return unsub;
  }, [authReady, user]);

  // Live room listeners (only when signed in + activeRoomId set)
  useEffect(() => {
    if (!authReady || !user || !activeRoomId) {
      setRoom(null);
      setTeams([]);
      setBids([]);
      setSoldPlayers([]);
      setHistory([]);
      setVotes([]);
      setChats([]);
      setTrades([]);
      setMatches([]);
      setNotifications([]);
      return;
    }

    const rId = activeRoomId;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'rooms', rId),
        (snap) => {
          setRoom(snap.exists() ? (snap.data() as RoomDoc) : null);
        },
        (err) => {
          console.warn('Room listener error:', err);
          if (String(err).includes('permission-denied')) {
            handleFirestoreError(err, OperationType.GET, `rooms/${rId}`);
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'teams'), limit(10)),
        (snap) => {
          setTeams(snap.docs.map((d) => d.data() as TeamDoc));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'bids'), orderBy('createdAt', 'desc'), limit(35)),
        (snap) => {
          setBids(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BidDoc, 'id'>) })));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'soldPlayers'), limit(100)),
        (snap) => {
          setSoldPlayers(snap.docs.map((d) => d.data() as SoldPlayerDoc));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'auctionHistory'), orderBy('createdAt', 'desc'), limit(80)),
        (snap) => {
          setHistory(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuctionHistoryDoc, 'id'>) })));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'votes'), limit(10)),
        (snap) => {
          setVotes(snap.docs.map((d) => d.data() as VoteDoc));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'chats'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          setChats(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatDoc, 'id'>) }))
              .reverse()
          );
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'trades'), limit(30)),
        (snap) => {
          setTrades(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TradeDoc, 'id'>) })));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'matches'), orderBy('matchNumber', 'asc'), limit(30)),
        (snap) => {
          setMatches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchDoc, 'id'>) })));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rooms', rId, 'notifications'), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationDoc, 'id'>) })));
        },
        () => {}
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, activeRoomId]);

  const myTeam = useMemo(
    () => (user ? teams.find((t) => t.ownerUid === user.uid) || null : null),
    [teams, user]
  );

  // Presence heartbeat on visibility change (quota-friendly, no tight polling!)
  useEffect(() => {
    if (!activeRoomId || !myTeam) return;
    const syncPresence = () => {
      void updateTeamFields(activeRoomId, myTeam.teamId, {
        isOnline: document.visibilityState === 'visible',
        lastSeenMs: Date.now(),
      }).catch(() => {});
    };
    syncPresence();
    document.addEventListener('visibilitychange', syncPresence);
    return () => document.removeEventListener('visibilitychange', syncPresence);
  }, [activeRoomId, myTeam?.teamId]);

  const isGlobalAdmin = Boolean(
    user?.emailVerified && user?.email?.toLowerCase() === GLOBAL_ADMIN_EMAIL.toLowerCase()
  );
  const isRoomAdmin = Boolean(isGlobalAdmin || (user && room && room.adminUid === user.uid));

  const players = useMemo(() => {
    const map = new Map<string, PlayerRecord>();
    globalPlayers.forEach((p) => map.set(p.id, p));
    customPlayers.forEach((p) => map.set(p.id, p));
    return Array.from(map.values()).sort((a, b) => b.ratingOverall - a.ratingOverall);
  }, [globalPlayers, customPlayers]);

  const setTheme = (t: ThemeId) => {
    setThemeState(t);
    if (user) {
      void upsertUserProfile({
        uid: user.uid,
        displayName: user.displayName || 'FPL Owner',
        theme: t,
      }).catch(() => {});
    }
  };

  const setColorMode = (m: ColorMode) => {
    setColorModeState(m);
    if (user) {
      void upsertUserProfile({
        uid: user.uid,
        displayName: user.displayName || 'FPL Owner',
        colorMode: m,
      }).catch(() => {});
    }
  };

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    if (user) {
      void upsertUserProfile({
        uid: user.uid,
        displayName: user.displayName || 'FPL Owner',
        soundEnabled: enabled,
      }).catch(() => {});
    }
  };

  const wishlistIds = profile?.wishlistIds || [];
  const toggleWishlist = (playerId: string) => {
    if (!user) return;
    const next = wishlistIds.includes(playerId)
      ? wishlistIds.filter((id) => id !== playerId)
      : [...wishlistIds, playerId].slice(0, 100);
    void upsertUserProfile({
      uid: user.uid,
      displayName: user.displayName || 'FPL Owner',
      wishlistIds: next,
    }).catch(() => {});
  };

  const setActiveRoomId = (code: string) => {
    const upper = code.trim().toUpperCase();
    setActiveRoomIdState(upper);
    localStorage.setItem('fpl_room_id', upper);
    if (user && upper) {
      void upsertUserProfile({
        uid: user.uid,
        displayName: user.displayName || 'FPL Owner',
        activeRoomId: upper,
      }).catch(() => {});
    }
  };

  const signInGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully!', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      showToast(msg, 'error');
      throw error;
    }
  };

  const logout = async () => {
    await signOut(auth);
    setActiveRoomIdState('');
    localStorage.removeItem('fpl_room_id');
    setActivePage('home');
    showToast('Signed out.', 'info');
  };

  const navigate = (page: PageId) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <FplContext.Provider
      value={{
        user,
        authReady,
        isGlobalAdmin,
        isRoomAdmin,
        profile,
        theme,
        colorMode,
        soundEnabled,
        setTheme,
        setColorMode,
        setSoundEnabled,
        toggleWishlist,
        wishlistIds,
        signInGoogle,
        logout,
        activePage,
        navigate,
        activeRoomId,
        setActiveRoomId,
        room,
        teams,
        myTeam,
        bids,
        soldPlayers,
        history,
        votes,
        chats,
        trades,
        matches,
        notifications,
        hallOfFame,
        players,
        reloadPlayers,
        selectedPlayerId,
        setSelectedPlayerId,
        showToast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </FplContext.Provider>
  );
};

export function useFpl(): FplContextValue {
  const ctx = useContext(FplContext);
  if (!ctx) throw new Error('useFpl must be used within FplProvider');
  return ctx;
}
