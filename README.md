# GameRecordHub

## QA environment

The QA deployment is isolated in the `gamerecordhub-qa` Firebase project:

- Hosting: `https://gamerecordhub-qa.web.app`
- Firebase Authentication: QA users and credentials
- Firestore: QA database with the same rules as production

Deploy QA with `npm run deploy:qa`. This runs the unit tests and a QA-specific
Angular build before deploying. The QA build is the only build that exposes the
email/password form used by browser tests.

Run the Playwright suite against the deployed QA application with:

```bash
QA_E2E_EMAIL=qa-user@example.com \
QA_E2E_PASSWORD='...' \
npm run test:e2e:qa
```

The Azul, Harmonies and Wingspan tests cover every supported player count,
including tie-breaks and solo play. Their save-and-reload checks require the QA
credentials and create game records in the QA database.

Set `QA_BASE_URL` to target a different QA Hosting channel. In GitHub, configure
the `QA` environment with `FIREBASE_SERVICE_ACCOUNT_GAMERECORDHUB_QA`,
`QA_E2E_EMAIL`, and `QA_E2E_PASSWORD` secrets. The `QA deployment and end-to-end
tests` workflow deploys QA manually and then executes Playwright against that URL.
It deploys Hosting and Firestore rules only, so sign-in providers must already be
set up with `npm run deploy:qa`.

One-time Firebase setup:

Email/Password Authentication is deployed from `firebase.qa.json`. Create the
QA test user whose credentials are stored in the GitHub `QA_E2E_EMAIL` and
`QA_E2E_PASSWORD` environment secrets after the first QA deployment.

Production never renders the QA credential form.

Angular 22 application for recording board game sessions, backed by Firebase Authentication and Cloud Firestore.

Open a completed game from your private history or a leaderboard entry to view
its score sheet without editing it. New Lost Cities and calculated Concordia
games include the original scoring inputs; older games display the round or deity
totals that were saved.

Dominion supports two to four players. Enter each player's Estates, Duchies,
Provinces, Curses and Gardens, plus the total number of cards in their deck for
Gardens. Use the signed adjustment for expansion scoring. When the highest
scores are tied, enter turns for those players: fewer turns wins, otherwise the
victory is shared.

Azul supports 2-4 players: enter the score-track total and completed rows,
columns, and color sets; final bonuses are calculated automatically, with
completed rows breaking ties. Harmonies supports 1-4 players: enter landscape
and animal points, with animal cubes placed breaking ties. Wingspan supports
1-5 players: enter bird, bonus card and goal points, eggs, cached food and tucked
cards; unused food breaks ties. Solo Harmonies and Wingspan games record only
the player's score, not an opponent or Wingspan Automa result, and are excluded
from competitive win rates.

Player profiles show an overall Elo and separate ratings for each game, derived
from the account's saved history. Ratings start at 1000 and are recalculated
chronologically (using game IDs to break timestamp ties). Each multiplayer game
compares every pair simultaneously, averaging changes across opponents with
K=32. A score margin multiplies each change by 1 plus the absolute score
difference divided by the greater absolute score (at least 1), capped at 2.
Equal scores use the game's tie-break rules; a remaining tie counts as a draw.
Solo games do not affect ratings. Unlinked opponents are always treated as
1000-rated guests; older records without linked profiles cannot update a profile.

Any player can forfeit from the score sheet of a multiplayer game. With two players,
the other one wins and the game ends. With more, the others play on, and everyone
who forfeited shares last place. The last player standing wins. Forfeits can be undone
until the game is saved, and are kept with the unfinished game on the device. The
history keeps the totals and places of such a game, not its full score sheets. Forfeits
count as losses for Elo, without a score margin, and players who all forfeited tie with
each other. Leaderboards list only the scores of players who finished, and none when a
single player was left. `src/app/shared/sheet-forfeits.ts` holds this logic.
Editing or deleting history can change subsequent ratings.
Select a player on the Players page to open their profile, see their scores and
game history, or rename them. Select a game to open that player's score sheet.

Clank! Catacombs supports 2-4 players. Enter artifact, gold, other token and
card points and each player's outcome. Escaping adds 20 mastery points;
players without an artifact or knocked out in the Depths score zero. Artifact
value breaks tied scores. Do not include mastery in other token points.

Eight more games use the same end-of-game sheet: Targi (2 players), It's a
Wonderful World (1-5), Hansa Teutonica (2-5), Zenith (2, or two teams), Catan
Duel (2), Catan (3-6), MLEM: Space Agency (2-5) and Dice Hospital (1-4). Totals
and tie-breaks are calculated from the entries. Catan and Catan Duel can only be
saved once a player has 10 or 7 points. Zenith is won by meeting a victory
condition, so the winner can have fewer discs.

Skyjo (2-8) and Scattergories (2-6) are entered round by round. In Skyjo, enter
the points on the cards and choose who ended each round: their points double
when they are positive and not the only lowest score. The lowest total wins once
a player reaches 100 points, and its leaderboard lists the lowest scores first.

Flip 7 (3-8) is entered round by round too. The highest total wins once a player
reaches 200 points, and a tie for first place needs another round.

Ticket to Ride (2-5), Carcassonne (2-5), Terraforming Mars (1-5), Ark Nova
(1-4), Dune: Imperium – Uprising (1-4), Everdell (1-4), 7 Wonders (3-7) and
7 Wonders Duel (2) use the end-of-game sheet, for the base games. Ark Nova totals
follow the original rulebook and can be negative; boards with the newer scores
show 100 points more. 7 Wonders science is calculated from the symbols. In
7 Wonders Duel, a military or scientific supremacy wins whatever the scores are.

Agricola (1-4) and Scythe (1-5) use the end-of-game sheet too, for the base
games: enter what is on the board and the points are calculated.

Some sheets work out points from what players have in front of them:

- Harmonies and Cascadia (1-4) support both ways of scoring. Enter the points of
  each category, or set Scoring to "Calculate from the board" and count tokens or
  animals. Harmonies covers both sides of the board; Cascadia covers wildlife
  cards A-D and the family and intermediate variants, and always works out the
  largest habitat bonuses.
- Sushi Go! (2-5) takes the points of each round and the puddings, or works them out
  from the cards of each round when Scoring is set to "Calculate from the cards". Tied
  players share the maki and pudding points.
- Fantasy Realms (2-6) scores the cards tapped in each hand, for the base game
  without expansions: wild cards, Book of Changes, and blanked or cleared cards.

What was entered is saved with the points as `inputs` on each score document, and
the app checks that they match before saving. Firestore rules check the points and
the format of the inputs, not that one follows from the other.

Sushi Go Party! (2-8) takes the points of each of the three rounds and of the desserts.
The most dessert cards break ties. The points of each card are not worked out.

Skull King (2-8, ten rounds) and Wizard (3-6, 60 cards divided by the number of
players) are entered round by round with bids and tricks. Skull King bonus points
are entered as a number. In both games, tied players share the victory.

Splendor (2-4), Splendor Duel (2), Qwixx (2-5), Yahtzee (1-6), Patchwork (2),
Calico (1-4), Point Salad (2-6), Faraway (2-6), Great Western Trail (2-4), Lost
Ruins of Arnak (1-4), Brass: Birmingham (2-4), Viticulture (1-6), Earth (1-5)
and SETI (1-4) use the end-of-game sheet. Kingdomino (2-4) and Forest Shuffle
(2-5) do too, and can also be calculated from the properties or the cards. Point
Salad and Faraway take the points of each card, not the cards themselves.

6 nimmt! and UNO (2-10), Hearts (3-6), Rummikub (2-6), Qwirkle (2-4) and
Phase 10 (2-6) are entered round by round. Hearts works out shooting the moon,
Rummikub the points lost to the winner, and Phase 10 the phase each player is on.
French Tarot (3-5) and Belote (two teams, classic to 1000 points) are entered
deal by deal: `src/app/features/round-sheets/deals.ts` holds their rules.

## Firebase project

- Project ID: `gamerecordhub-ce47c`
- Web app: `GameRecordHub`
- Authentication: Google Sign-in
- Firestore: Standard edition, `(default)` database in `nam5`
- Hosting: https://gamerecordhub-ce47c.web.app

The Firebase web configuration in `src/app/core/firebase/firebase.ts` contains public client identifiers, not server credentials. Never add service-account keys to this repository.

## Local development

```bash
npm install
npm ci --prefix functions
npm start
```

Open `http://localhost:4200`. Google Sign-in and `localhost` are configured as authorized Firebase Authentication origins.

## Build and test

```bash
npm run build
npm run test:ci
npm run test:coverage
```

With Java and the Firebase CLI installed, test the score-sheet Firestore rules
locally without accessing a production project:

```bash
firebase emulators:exec --project demo-score-sheets --only firestore 'node e2e/score-sheets-rules.mjs'
firebase emulators:exec --project demo-more-games --only firestore 'node e2e/more-games-rules.mjs'
firebase emulators:exec --project demo-clank-catacombs --only firestore 'node e2e/clank-catacombs-rules.mjs'
firebase emulators:exec --project demo-forfeits --only firestore 'node e2e/forfeit-rules.mjs'
firebase emulators:exec --project demo-sea-salt-paper --only firestore 'node e2e/sea-salt-paper-rules.mjs'
```

## Search engine optimization

Production uses `https://gamerecordhub.party` as its canonical domain.
Maintain the public calculator paths, English titles, and descriptions in
`src/app/core/seo/pages.json`, and add corresponding translations to the
language dictionaries. The build generates crawlable HTML for those paths,
plus `robots.txt` and a sitemap. The Angular app updates metadata as visitors
navigate or change languages. Private pages are marked noindex.

Production pages also include structured data: the site name on the games page
and breadcrumbs on each calculator. Shared links use `public/social-card.png`
(1200 × 630) as their preview image.

The QA build generates noindex pages, blocks crawling in `robots.txt`, and
does not publish a sitemap. Run `npm run test:seo` to test the generator.

## Code quality and test coverage

The `sonarcloud.yml` GitHub Actions workflow runs the tests, enforces the
coverage limits set in `karma.conf.js`, and builds the app.

SonarQube Cloud checks each pull request separately with Automatic Analysis,
which is configured in `.sonarcloud.properties`. It reports bugs,
vulnerabilities, code smells, duplication and technical debt, but not test
coverage. Translation dictionaries, the game list in `src/app/shared/games.ts` and
the translated privacy policy in `src/app/features/privacy/privacy.content.ts` are
excluded from duplication detection because their repeated structure is
intentional; they remain included in code analysis.

Generated reports in `coverage/` are not committed.

## Deploy Firebase resources

Hosting tells browsers never to cache pages (every address without a file extension),
so a release applies on the next visit. Keep `firebase.json` and `firebase.qa.json` in step.

The Firebase project alias is configured in `.firebaserc`.

```bash
npx -y firebase-tools@latest deploy --only auth,firestore:rules
npm run deploy
```

### Deploy production from GitHub

The `Production deployment` workflow runs `npm run deploy` from `main`. Start it
manually in the Actions tab; merging does not deploy. Each run is listed in the
repository's deployments. Sign-in providers are not deployed by it.

One-time setup:

1. Create a `production` environment in the GitHub repository settings and limit
   its deployment branches to `main`.
2. In the `gamerecordhub-ce47c` Google Cloud project, create a service account for
   deployments. Start with the Firebase Admin, Service Account User and Secret
   Manager Admin roles; if a deployment is denied, its log names the missing
   permission.
3. Add these secrets to the `production` environment:
   - `FIREBASE_SERVICE_ACCOUNT_GAMERECORDHUB_PROD`: the JSON key of that account
   - `GA4_PROPERTY_ID`, `GA4_REPORTING_SERVICE_ACCOUNT` and `FEEDBACK_EMAIL`: the
     values in the ignored `functions/.env.gamerecordhub-ce47c` file

`FEEDBACK_SMTP_PASSWORD` stays in Google Secret Manager and is not needed in GitHub.

## Android app

`android/` is a Trusted Web Activity: a small app that opens https://gamerecordhub.party
full screen in Chrome. Deploying the site updates the app, so a new Google Play release is
only needed to change what is in `android/` (icon, name, colors, Android version).

Open the `android` folder in Android Studio to run it, or build from the terminal with
`JAVA_HOME` set to Java 17 or newer:

```bash
cd android && ./gradlew assembleDebug
```

For a release, raise `versionCode` in `android/app/build.gradle`, then use Build > Generate
Signed App Bundle in Android Studio. Keep the upload key and its password out of this
repository, with a backup.

Android hides the browser bar only when `public/.well-known/assetlinks.json` lists the
SHA-256 fingerprint of the key that signed the app. For Google Play, that is the app signing
key shown in Play Console, not the upload key. The file is not there yet: add it after the
first upload.

The site can also be installed from a browser. `public/sw.js` only provides the page shown
offline; every other page comes from the network. `UpdateService` offers a refresh when a
newer version was deployed while the app stayed open.

## Admin analytics setup

The admin console counts completed game records across all users, including
older records, grouped by game and by UTC day for the last 30 days, including
daily trends for each game type. An
admin-only callable reads only the game type and completion date and returns
aggregate counts, never individual records. It scans the game collection group
when the dashboard opens, so reads, latency and cost grow with the number of
saved games. Use the dashboard refresh button to update these counts.

The visitor and score-sheet opening statistics use GA4 events from when
tracking was enabled. An opening is not proof of a game being played. The
tracked-save visitor count is not the number of saved records: events may be
blocked, delayed or duplicated. Funnel counts are distinct users per event,
not an ordered conversion funnel, and language groups can overlap. Custom
dimensions may take time to appear and are not retroactive. Sampling,
thresholding or truncated reports cause an error instead of displaying
incomplete totals.

Separate daily GA4 trends show unique site-visit users, score-sheet openings
(all games or one game), and unique language users over the last 30 days.
Their dates use the GA4 property time zone, which may differ from the UTC
saved-game dates. Language groups can overlap. A separate callable loads these
trends so an error does not hide the other dashboard reports.

The active visitor count is GA4's approximate distinct active users over the
last five minutes, not an instantaneous online count. It refreshes every minute
while an administrator keeps the dashboard open; blocked collection can
undercount visitors. Each refresh invokes a separate Cloud Function and GA4
Realtime Data API request, which count toward their quotas and may incur costs.
Realtime errors are shown separately and do not hide historical reports.

Analytics and the admin dashboard are disabled in QA. QA deployments do not
deploy the reporting function or require a GA4 property, service account, or
admin user. Backend unit tests use mocks and do not contact QA or production.
When releasing these changes, deploy the reporting functions before Hosting so
the new dashboard receives the expected response and saved-games callable.

Before deploying production:

1. Link the Firebase project to its GA4 property, enable the Google
   Analytics Data API in Google Cloud, and use the Blaze plan required by Cloud
   Functions. The reporting function uses Node.js 22. Check quotas and billing.
   The production web config already has a measurement ID. Development mode
   and localhost never send events.
2. In GA4 Admin, register event-scoped custom dimensions `game_slug` and
   `app_language` with those exact event parameter names. Allow time for GA4
   processing. Do not send player names, scores, email addresses or UIDs.
3. Give a dedicated runtime service account the GA4 Viewer role on that same
   property. Google Cloud IAM access alone does not grant access to GA4. Also
   grant the runtime account Firestore read access (for example, the
   `roles/datastore.viewer` IAM role) for the aggregate saved-games report.
   This role grants access to the database beyond the fields returned by the
   callable; review its scope and use a dedicated service account. The deployer
   must also have permission to act as the service account. Do not create or
   commit service-account keys.
4. Configure Firebase Functions parameters `GA4_PROPERTY_ID` (numeric property
   ID) and `GA4_REPORTING_SERVICE_ACCOUNT` (runtime service account email).
   Firebase CLI prompts on deployment, or use the ignored
   `functions/.env.<project-id>` file. Never point QA at production Analytics.
5. Grant the admin claim to the intended existing Firebase Auth UID using
   trusted Admin SDK credentials. Obtain the UID from Firebase Authentication
   and confirm the project and account before running the following locally
   after `gcloud auth application-default login`:

   ```bash
   cd functions
   GOOGLE_CLOUD_PROJECT=your-project-id ADMIN_UID=your-auth-uid node -e \
     'const {initializeApp}=require("firebase-admin/app"); const {getAuth}=require("firebase-admin/auth"); initializeApp(); const a=getAuth(); a.getUser(process.env.ADMIN_UID).then(u=>a.setCustomUserClaims(u.uid,{...u.customClaims,admin:true})).then(()=>console.log("Claim set")).catch(e=>{console.error(e);process.exitCode=1})'
   ```

   Sign out and back in (or refresh the ID token) after the change. Only grant
   this claim to trusted administrators; the callable checks it server-side.
   The console does not grant access to private game records.

Google Analytics is only loaded after a visitor accepts it in the cookie banner,
so the statistics leave out everyone who declines or does not answer. Visitors can
change their answer with "Cookie settings" in the footer, which also removes the
`_ga` cookies when they decline. The answer is kept in the browser for 180 days.
QA shows the banner too, but never collects anything.

For visitors who accept, signed in or not, the app collects its events plus automatically
collected GA4 data. Review the applicable privacy notice, consent requirements,
retention, and GA4 settings before enabling collection; this setup alone does
not establish legal compliance. Analytics blockers and unsupported browsers
can prevent collection.

### Feedback email

The `/feedback` page calls the `sendFeedback` function, which emails the message
through Gmail. Guests can use it. It allows 5 messages an hour per sender and 30
in total, and does not store them. QA has no functions, so it cannot deliver messages.

Before deploying production:

1. Turn on 2-Step Verification for the Gmail account and create an app password
   at <https://myaccount.google.com/apppasswords>. Never commit it.
2. Save it as a secret; the command asks for the value:

   ```bash
   npx -y firebase-tools@latest functions:secrets:set FEEDBACK_SMTP_PASSWORD --project gamerecordhub-ce47c
   ```

3. Set `FEEDBACK_EMAIL` to that Gmail address in the ignored
   `functions/.env.gamerecordhub-ce47c` file, or enter it when the deployment asks.

Deploy the function before Hosting, so the page never appears without it.

### Data export, account deletion and privacy policy

`/account` lets users download their saved data as a JSON file. The browser reads it
with the user's own permissions, so it works in QA too. When a new collection is
added under `users/{uid}`, add it to `data-export.service.ts`.

Users delete their account on `/account`. The `deleteAccount` function deletes the
`users/{uid}` document with everything under it, then the Firebase sign-in, for the
caller only. If the data cannot be deleted, the sign-in is kept so the user can try
again. The page is open to guests, so app stores can link to it. QA has no
functions, so accounts cannot be deleted there.

The function runs as the default compute service account, which needs permission to
delete Firestore documents (Cloud Datastore User) and users (Firebase Authentication
Admin). After deploying, delete a test account in production to check both. Deploy
the function before Hosting. Store user data only under `users/{uid}`, or extend
the function.

The policy on `/privacy` is in `src/app/features/privacy/privacy.content.ts`, in every
language. Update it, and its date, whenever the app collects or shares something new.

Deploy with `npm run deploy` or `npm run deploy:qa`, which run Angular and
Functions tests and the appropriate production build first. The Functions
dependencies currently have moderate transitive npm audit findings; review
`npm audit --prefix functions --omit=dev` before deploying.

## Features

- Scores are saved automatically in this browser's local storage after every change.
  Home lists the unfinished games, to continue or discard them, and any number can be
  open at once, also of the same game. Opening a game from the library starts a new
  one. They work offline and without signing in, but do not follow an account to
  another device. A game leaves the list once it is saved to the history. Score sheets
  register their fields with `keepSheet` in `src/app/core/drafts/keep-sheet.ts`; add
  any new field there, or it is lost when the game is continued.
- Private per-game leaderboards list every player's saved score, including
  temporary players, ranked by points. Tied scores share a rank, and the next
  distinct score receives the next consecutive rank. The app reads
  only the signed-in user's game summaries for the selected game; viewing all
  scores incurs Firestore reads proportional to that user's saved games.
- Google Sign-in with a dedicated login page
- Runtime language selection for Canadian/American/UK English, Canadian/European
  French, Spanish, and German
- Supported-games library for Lost Cities, Sea Salt & Paper, Castle Combo, Concordia, and The Castles of Burgundy
- Official 2-player, 3-round Lost Cities score sheet
- Sea Salt & Paper round table for 2–4 players with automatic totals
- Concordia base-game scoring for 2–5 players, calculated or entered manually by deity
- The Castles of Burgundy base-game final scoring for 2–4 players
- Automatic expedition scoring, including investment multipliers and the 8-card +20 bonus
- Immutable completed-game history under the signed-in user's private `users/{uid}/games` collection

Localization is centralized in `src/app/core/i18n/`: the service owns locale
selection and formatting, while each language dictionary is maintained in its
own typed file. English is part of the startup bundle; the other languages are
downloaded when first used, before the app starts if one was saved. The selected locale is persisted in local storage and regional
date formatting uses the matching `Intl` locale. `en-UK` is accepted as an alias
for the standard `en-GB` identifier.

### The Castles of Burgundy scoring

The base game supports 2–4 players. At the end of the game, enter each
player's score from the game's score track **before** final scoring, followed
by their leftover resources and the counts corresponding to knowledge tiles
they own. Each unsold goods tile and Silverling is worth one point; every pair
of workers is worth one point. Knowledge tiles 15 and 16–23/24 award three and
four points per matching item, respectively; tiles 25 and 26 award one and two.
Points earned during play cannot be reconstructed from the final estate alone.
Enter each player's empty spaces and position in the final turn order. Ties go
to the player with fewer empty spaces, then the one later in final turn order.

Signed-in users can save one unfinished game to their private account and
resume it on another device with Save progress. Like every game, it is also saved
automatically on the device it is scored on. If a number is invalid, saving selects its player
and highlights the field; tie-break details may be left blank in a draft.
A newer save on another device causes a conflict
instead of silently overwriting it. Guests can calculate scores but cannot
save them. Completing a game atomically creates the history record and removes
the unfinished draft. Scores and drafts use per-player Firestore documents;
loading them incurs one read per player in addition to the summary read.

Rules: [2011 base-game rulebook](https://cdn.1j1ju.com/medias/04/f5/f9-the-castles-of-burgundy-rulebook.pdf).

### Concordia scoring

The base game supports 2–5 players. Enter players in clockwise seating order.
Calculate scores from coins, goods, houses, colonists and cards, or enter final
points for each deity manually. For Minerva, enter the sum of the values printed
on the relevant specialist cards for each good. Both entry modes retain their
own drafts when switching. The Concordia card adds 7 points separately in both
modes. Saved games retain the selected mode and final points by deity, not the
individual game pieces used in the calculation. Ties are awarded to the Praefectus Magnus holder or the next tied player
who would receive it, passing to the right (counterclockwise).

Rules: [Concordia rules summary](https://www.ultraboardgames.com/concordia/game-rules.php).
Concordia's per-player deity breakdowns are stored atomically in score
subcollection documents; deleting a game document does not automatically delete
its subcollection in Firestore.

New Castle Combo and Dominion games also store player scores atomically in
subcollection documents. Older Castle Combo games retain their inline scores and
remain readable. Deleting a game does not automatically delete its score documents.

To exercise the Castle Combo, Concordia and Dominion Firestore rules against a local
emulator (with Java and the Firebase CLI installed), run:

```bash
firebase emulators:exec --project demo-castle-combo --only firestore "node e2e/castle-combo-rules.mjs"
firebase emulators:exec --project demo-concordia --only firestore "node e2e/concordia-rules.mjs"
firebase emulators:exec --project demo-dominion --only firestore "node e2e/dominion-rules.mjs"
```

### Lost Cities scoring

For each started expedition, the calculator uses `(number-card total - 20) × (1 + investments)`, then adds 20 if the expedition contains at least 8 total cards. An untouched expedition scores 0. Match totals sum all 3 rounds; the highest total wins and equal totals are saved as a tie.

The rule implementation was cross-checked using [UltraBoardGames' rule summary](https://www.ultraboardgames.com/lost-cities/game-rules.php). The publisher PDF could not be retrieved automatically, so spot-checking unusual edge cases against the physical rulebook is recommended.

### Sea Salt & Paper scoring table

Sea Salt & Paper supports 2–4 players and ends when a player reaches 40 (2 players), 35 (3 players), or 30 points (4 players). Tied totals are resolved using the final-round score. The app stores final round scores entered by players rather than calculating individual card combinations. Rules were cross-checked against the [Board Game Arena rules summary](https://en.doc.boardgamearena.com/Gamehelpseasaltpaper).

Firestore rules allow an authenticated user to access only their own profile and immutable game history, enforce the completed-game schema, and validate round totals and the winner. Treat these prototype rules as requiring review before broad public release.
