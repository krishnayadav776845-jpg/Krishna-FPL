# FPL setup (Stage 1)

## Firebase
1. At console.firebase.google.com, create a project.
2. Authentication > Sign-in method: enable **Anonymous**.
3. Firestore Database: create it in production mode.
4. Project settings > Your apps > Web: register an app and copy its values into `config.js`.
   This config is not a secret; `firestore.rules` protects the data.

## Deploy (on a computer with Node.js)
    npm install -g firebase-tools
    firebase login
    cd fpl
    firebase use --add
    firebase deploy

## Invite friends
Open the hosting link, create a room, then send the link and room code to 5 friends.
The auctioneer also owns a team. Keep the auctioneer's phone open: it closes each sale when the timer ends.

## Phone test checklist
- 6 devices join; a 7th is refused.
- A bid shows on all phones; a higher bid replaces it.
- Timer ends: the winner is charged once.
- Bid above wallet, or by the current leader: refused.
- Turn off data, turn it on again: state returns.
- One browser keeps one identity, so use separate phones.

## Database
`rooms/{code}`: host, status, settings, teams, current player, history.
`rooms/{code}/presence/{uid}`: last seen.

## Limits
- Not yet tested against a live Firebase project.
- No Cloud Functions: bids are checked by security rules, but the auctioneer's device writes sales and wallets, so the auctioneer is trusted.
- Not built yet: minimum squad/wicketkeeper checks, editable settings, photos, player edit/delete/import, AI, Playing XI, ratings, voting, match simulator, chat, themes, PDF export.
