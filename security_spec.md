# FPL Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info` and readable only by `userId == request.auth.uid` or global admin.
3. **Single Admin Source of Truth**: Global admin is verified via `/admins/{uid}` or the runtime admin email (`krishnayadav776845@gmail.com`) with `email_verified == true`. Room admin is strictly `room.adminUid == request.auth.uid`.
4. **No Self-Allocated Budgets**: Team owners cannot edit `budgetRemainingLakhs`, `budgetSpentLakhs`, `squadCount`, `overseasCount`, `wkCount`, `isApproved`, or `ownerUid`. Only the room admin can settle wallets on SOLD/trade.
5. **Monotonic Bids**: Team owners can only update `/rooms/{roomId}` during `status == 'live'` on bid-only keys (`currentBidLakhs`, `currentBidderTeamId`, `currentBidderName`, `bidCount`, `timerEndsAtMs`, `updatedAt`), with `incoming.currentBidLakhs > existing.currentBidLakhs` and matching an approved team owned by `request.auth.uid`.
6. **Duplicate Prevention**: `/soldPlayers/{playerId}` uses `playerId` as document ID; `/votes/{voterUid}` uses `voterUid` as document ID.
7. **No Self-Voting**: Votes require `voterUid == request.auth.uid`, `votedTeamId != voterTeamId`, and `room.votingOpen == true && room.votingClosed != true`.
8. **Immutable Audit Logs**: `bids`, `auctionHistory`, `chats`, and `notifications` cannot be modified or deleted by normal participants.
9. **Path & Size Bounds**: Every ID matches `^[a-zA-Z0-9_\-]+$` (≤ 128 chars). Every string enforces `.size()`. Every array enforces `.size() <= MAX`.
10. **Strict Server Timestamps**: `createdAt`, `updatedAt`, and `soldAt` validate `== request.time`.

## 2. Dirty Dozen Malicious Payloads (All MUST Return PERMISSION_DENIED)
1. **Unverified Admin Spoof**: Token `{ email: 'krishnayadav776845@gmail.com', email_verified: false }` creating `/players/virat`.
2. **PII Cross-Read**: Owner B reading `/users/{ownerAUid}/private/info`.
3. **Budget Inflation**: Owner A updating `/rooms/FPL2027/teams/{teamA}` with `{ budgetRemainingLakhs: 999999 }`.
4. **Shadow Field Injection**: Owner A creating `/rooms/FPL2027/bids/b1` with `{ ..., isAdmin: true }`.
5. **Lower/Equal Bid Attack**: Owner B bidding `200` when `currentBidLakhs` is `500`.
6. **Bid When Paused**: Owner B bidding while `room.status == 'paused'`.
7. **Self-Vote Attack**: Owner A writing `/rooms/FPL2027/votes/{ownerAUid}` with `{ voterTeamId: 'tA', votedTeamId: 'tA' }`.
8. **Vote After Close**: Owner A voting when `room.votingOpen == false`.
9. **Duplicate Player Sale**: Second create to `/rooms/FPL2027/soldPlayers/virat_kohli` by non-admin.
10. **Room Hijack**: Owner B changing `adminUid` or `status` on `/rooms/FPL2027`.
11. **ID Poisoning**: Creating `/rooms/{'a'.repeat(500)}`.
12. **Client Timestamp Forgery**: Creating a bid with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
