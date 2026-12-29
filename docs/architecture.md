# Architecture

## Parts

- **Website** (`src`): React, built by Vite into static files. All announcements are built and mixed in the browser.
- **Live trains** (`server`): a small Node service without dependencies. It also looks into the folder with the recordings. The name stayed, so that existing installations keep working. Node runs its TypeScript directly.
- **nginx** (`deploy/nginx.conf`): serves the website, the recordings below `/recordings`, and passes `/api` on. It runs without root and writes no access log. It takes the address of a visitor from `X-Forwarded-For` only when the request comes from a private network, and looks up `live-trains` again every 10 seconds, because the address of that container changes when it is created anew.

## Design

- **The original look** of the program in the Vista desktop of c3search v3 is kept: glossy blocks, the split-flap board with its VU meter, coloured icons and the conductor's cap with tips. Several new designs were tried and dropped. The page shows the inside of the program without a window or desktop around it, and is the same for light and dark systems.
- **Differences:** the name and a volume slider stand in the command bar, because there is no window title and no mixer.
- **Simplified against the original:** Play and Stop share one button, and there is no "Play all". It stays on Stop while the station is still heard after the speech, and Space does the same. The Play button above an announcement always starts it again. Flags translate an announcement. A block only shows its language if nothing around it does. "Tidy up" is only in the context menu of the empty area. The suggestions stand below the building area, so the blocks stay in place when the row comes and goes, and are hidden while they only repeat the pale block.
- **No logo or corporate design** of a railway company. The only allusion is the icon of the page: a red frame like that of the DB logo, but in the shape of a block and with the letters AB for "announcement blocks".

## Search engines and link previews

- **Name:** the project is called "Bahnansage", a simple word that says what it does. It was called Station Announcer and, for an hour, Heute ohne Halt before. The repository and the images are called `bahnansage`, like the domain.
- **Text before the start:** `index.html` holds a short description for search engines and for browsers without JavaScript. While the program loads, only the name in the blue bar and the background are visible, so the page does not jump. The text appears if the program has not started after 10 seconds.
- **`SITE_URL`** is the public address and is built into the website (`scripts/searchEngines.ts`): canonical address, preview image for shared links, structured data and `sitemap.xml`, which all need a full address. Without it the page says `noindex`, so a test copy does not end up in a search engine.
- **Text without JavaScript:** `index.html` holds a short description of the program. React replaces it at the start.
- **`robots.txt`** keeps crawlers away from the recordings and from the live trains, whose source allows few requests.

## Recordings

- **Only what is there is shown** (`GET /api/recordings`, `server/recordings.ts`): nobody has all sets, so the service reads the names of all files and tells the website which known recordings exist. The website asks once before it starts (`askForRecordings.ts`, awaited in `catalogue.ts`), so every other part only sees blocks that can be heard. For each voice the answer lists the missing or the present recordings, whichever is shorter. It names no unknown files. An answer is kept for 15 seconds. If the service does not answer within 5 seconds or cannot read the folder, everything counts as there, as it did before.
- **Known and present clips:** `knownClips.ts` lists every recording whose text is known, and the server uses the same file. `catalogue.ts` keeps those that exist, adds your own voices and searches in them.
- **Your own voices** (`server/ownVoices.ts`): every folder in `own` is a voice. The first folder below it is the kind of block, and the file name or a line in `texts.txt` is the text. They have no language, so they appear in every one. Only the folder `own` is read this way, so that a file put somewhere else by accident is not published in the list. Empty, too large and unreadable files are left out and named in the log. Browsers ask for these files again every time (`no-cache`), because they are replaced while the website runs, the known sets are kept for a week.
- **Same user:** both containers run as user 101, that of nginx. Otherwise the service could read files that nginx cannot serve.
- **Blocks of missing recordings:** the building area is only stored after a change, and nothing is removed from it while the service does not answer. Otherwise a short failure would delete blocks of your own voices for good.
- **Without the German recordings of `blechelse`** there are no random announcements, templates (except the Austrian one), live trains, suggestions or translations, because their sentences are made of its phrases. The same goes for a language: if only its phrases are missing, random announcements, templates and live trains are in German. Written sentences then use the recordings of all other voices.
- **Address:** `/recordings`, or `VITE_RECORDINGS_URL` when building. With another host the service is not asked, because it does not see that folder. Another host has to allow it with CORS, and its address has to be added to `connect-src` in `deploy/nginx.conf`.
- **Reading** (`recordings.ts`): at most 6 files at once, 20 s each, one more try if the server does not answer. A missing or empty file counts as not recorded.

## Announcements

- **Further voices:** `voices.json` lists clips of other sets, such as Berlin U-Bahn, Hamburg U-Bahn and S-Bahn, metronom and regional trains, from the folders `DB_DeutscheBahn`, `uestra_hannover`, `Hochbahn`, `S-Bahn Hamburg` and `oebb`. A clip is only listed when its text is certain: from a station number (EVA), a ril100 code, a station code of the Hochbahn, a text file of the set or a clear file name. Station recordings of Hamburg that say more than the name are marked "ausführlich", because the other words are not known. Every station recording of the voice "Ingrid" begins with the same gong and introduction, and "Endhaltestelle" marks its version for the last stop. Files with nothing but a number are left out, and copies between the sets are listed once. Random announcements and suggestions only use Blechelse, sentences as long as it is there.
- **Austrian trains** (`voices.json`, folder `oebb`): the recordings of the program "ÖBB Ansagen" (Ansager 1.3), 1,148 files with codes as names. The texts were found with speech recognition, and unclear station names were checked against the neighbouring stops in the route files of the program. The few files that stayed unclear are left out. Text in brackets such as "(2)" marks a second recording of the same words.
- **On board in Austria** is a template with the 401 route files of that program (`austrianRoutes.json`). Every announcement is kept exactly as it was put together there, only those with an unclear recording are missing. They are always in German, partly followed by English, and start without a gong.
- **Transcripts:** `catalogue.json` holds them. They come from the text list that lies in the set (`_info/2013_01_02_info.xls`) and were converted once, because the set has not changed since 2013.
- **Stations** have two files each, `ziele/variante1` and `ziele/variante2`. About nine of ten pairs are copies, the others have a longer name. Some files are empty, so the program tries the other one when both have the same text.
- **Failed recordings:** playing a block again retries it, at the earliest 10 seconds after it failed. The message that there is no sound only appears when no recording in use could be loaded. The French gong does not count, because it is no recording.
- **Pauses:** a block of its own for silence of 0.5, 1, 2 or 5 seconds, listed under "Pauses" for every voice and language. Its context menu changes the length. Translating keeps it, the board and the suggestions ignore it.
- **Gaps** between blocks (`timing.ts`) follow the sentence, for playback and export alike: 0.03 s inside a part, 0.18 s before a new part such as "über" or "Abfahrt", 0.45 s between sentences and 0.55 s after a gong. The silence inside the recordings is subtracted. A falling tone alone does not end a sentence, because the parts of a train number have it too. Next to a pause block there is no gap.
- **Rooms** (`acoustics/room.ts`): open platform (the default), station hall and underground station, or the plain recording. The voice goes through a horn loudspeaker (narrow band, slight distortion), further loudspeakers with a delay and a computed echo. Nothing is loaded for that. The choice is in `localStorage`.
- **Templates** (`templates/`): arriving, ready to depart, delay, other platform, cancelled, passing through, safety notice and on board in Austria. The fields only offer what was recorded, and the sentences are built in German and translated like the random ones.
- **Languages:** stations without an English or French recording of their own use the German one.
- **French gong:** it is synthesised in the browser and not a recording.
- **Random announcements** follow real routes (`routes.ts`) with the stops in the right order, platforms 1 to 14 and reasons that fit. Long-distance trains have numbers of their line, regional trains are called by their line, such as RE 1, as in real stations. Sentences follow announcements that were quoted from stations where such quotes were found. There is no extra train and no "Willkommen in", because these older recordings do not fit the newer sentences. In French only routes to Paris and Brussels are used.
- **Suggestions** (`suggesting.ts`) use the same routes. Train, number, destination and stops that are already there decide which routes still fit. They offer the next blocks and whole endings.
- **Next block in place:** the first suggestion also stands faintly behind the last block. A click or Tab on the last block takes it, Escape hides it, so that Tab moves the focus again.
- **One input** searches the blocks while typing and builds the sentence on Enter. If the whole text matches no recording, the list shows matches for its last words.
- **Moving:** dragging moves one block, with Shift also all blocks after it. The bar above an announcement moves all of it, and Shift+Del deletes the announcement whose bar or block was used last.
- **Swapping:** the arrow at the bottom of a block lists other recordings of the same folder and language. For stations it starts with the stops of the routes, and typing searches all of them.
- **Phones:** holding a finger on something for half a second opens its context menu (`useLongPress.ts`), because Safari on the iPhone never does this itself. Moving the finger drags as before. In a narrow window the list of blocks can be folded away, and below 480 px the volume slider is hidden. Buttons are larger on touch screens.
- **Context menus** exist for blocks on both sides, the bar above an announcement and the empty area. Nothing is only in a context menu that touch users need for building.
- **Background sounds** (`acoustics/scenes.ts`) are recordings of a station hall, an underground station and trains that arrive, depart or pass. The train follows 1.2 s after an announcement that says so. Another announcement cancels a train that has not come yet, and Stop ends everything. Without the files the voice is heard as usual.
- **Saving and export:** saved announcements, the volume and the chosen room are only in `localStorage`. The WAV export is mixed in the browser.
- **Tips** (`tips.ts`) depend on what is in the building area.

## Live trains

Shows the next trains of a German station and announces them (`src/announcer/live`, `server`).

- **Source:** [DBF](https://dbf.finalrewind.org), which reads the live data of Deutsche Bahn. It needs no key. The API of Deutsche Bahn needs an account, and Transitous has fewer platforms and no reasons for delays. Transitous would be the choice for underground trains and buses.
- **Many stations at once** are too much for the public DBF. It is open source and could then run on our own server.
- **Announce by itself:** a train is announced one minute before it arrives, or two minutes before it leaves if it starts there. With "Delays and changes" (off at first), new cancellations, other platforms and delays of 5 minutes or more of the next 30 minutes are announced too, and again when a delay changes by 5 minutes. What is known when it is switched on is not read out.
- **Full screen** (`src/announcer/departures`): a split-flap board with as many departures as fit, for example on a television. The train that is announced lights up. It shows no trains that end here. Below 760 px the remarks move to a second line. The board lies over the page, and the browser is only asked to hide its own bars, so it also works on an iPhone, which has no full screen for websites. The screen stays on while the board is open, if the browser allows it. It needs HTTPS for that.
- **Sentences** are built in German like the random ones and then translated. Delays are rounded, because recordings only exist in steps of 5 and 10 minutes. The texts for reasons are matched by words (`reasons.ts`), and a reason without a recording is left out. Stations opened after 2013 have no recording in Blechelse and stay silent, such as Hamburg Elbbrücken. All cancelled stops are read out, with "und" only before the last one that has a recording and a short pause between the others. RE and RB are read as letters, as at the stations. The live data spells some stations differently from the recordings, such as "Frankfurt(M)Taunusanlage", so several spellings are tried (`stations.ts`).
- **Times** are those of Berlin, whatever the clock of the visitor says.
- **Limits of the source:** 10 requests a minute for everybody together and one per station and minute. Our server sends at most 9 a minute, 4 of them for one visitor, one at a time, and only asks for a station again after 60 seconds. All visitors share the answers, which are only kept in memory. If the limit is reached or DBF fails, an answer of up to 10 minutes is shown with its time. After 403 or 429 it pauses as long as DBF asks for, at most an hour.
- **Request:** `GET /api/live-trains/8002548`. The number is the EVA number of a German station, so nothing a visitor types reaches DBF. The search for stations never leaves the browser.

## GitHub

- **Images** (`.github/workflows/images.yml`): checks the code, builds both images from `compose.yml`, starts them and asks for the page, its script and the live trains service (`scripts/tryImages.sh`). Only then they go to `ghcr.io`. DBF is not asked. Nothing is deployed: the server changes when somebody updates it.
- **Tags:** every build has its own tag out of commit, run and attempt, so that an old version can always be fetched again. `main` moves to the newest one, but not when an old run is repeated.
- **Publishing is a job of its own,** and only that job may write packages. Pull requests are built and tried without that right, because an update of a package or an action runs there before anybody has read it.
- **Weekly build:** the base images use moving tags, Node 26 and the stable nginx 1.30, so it brings their security fixes even if nobody changes the code. A new line of either is raised by hand, for Node also in both workflows and `@types/node`.
- **Platform:** `linux/amd64` only. An ARM server has to build the images itself.
- **Dependency checks** (`.github/workflows/dependencies.yml`): every day and when the packages change, `npm audit` looks for known vulnerabilities and wrong signatures. It is separate from the images, so a new report does not stop a fix from being published.
- **Updates** (`.github/dependabot.yml`): Dependabot opens pull requests on Mondays for npm packages and actions. New versions wait a week, because harmful releases are mostly found within days. Security updates do not wait, if they are switched on in the settings of the repository. TypeScript 7 is left out until `typescript-eslint` supports it.
- **Actions** are pinned to a commit, because a tag can be moved.
