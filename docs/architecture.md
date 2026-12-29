# Architecture

## Parts

- **Website** (`src`): React, built by Vite into static files. All announcements are built and mixed in the browser.
- **Live trains** (`server`): a small Node service without dependencies. Node runs its TypeScript directly.
- **nginx** (`deploy/nginx.conf`): serves the website, the recordings below `/recordings`, and passes `/api` on. It runs without root and writes no access log. It takes the address of a visitor from `X-Forwarded-For` only when the request comes from a private network, and looks up `live-trains` again every 10 seconds, because the address of that container changes when it is created anew.

## Design

- **The yellow departure poster** is the model: black print on yellow, heavy black rules and long-distance trains in red. The colours are in `src/theme.css` and the same for light and dark systems, because the poster is yellow at night too. Menus and dialogs are white paper.
- **Font:** Archivo Narrow. `src/main.tsx` waits up to 1.5 s for it, because `layout.ts` measures the words with it to place them.
- **An announcement is one line of print.** Every word has a rule on its left and its kind above it. The spoken word is black with yellow print, words already spoken are underlined, and words without a recording are dashed.
- **The timetable row** (`board/Timetable.tsx`) shows time, train, destination, stops, platform and remarks of the chosen announcement. Its headings and the title of the page follow the language of the announcement.
- **The parts** are columns at the bottom, one per kind. Large German stations come first, because the catalogue starts with rare ones. While searching, one list takes the place of the columns.
- **Flags** stand for German, English and French. Their names are in the tooltip and for screen readers.
- **No logo or corporate design** of a railway company.

## Recordings

- **Address:** `/recordings`, or `VITE_RECORDINGS_URL` when building. Another host has to allow it with CORS, and its address has to be added to `connect-src` in `deploy/nginx.conf`.
- **Reading** (`recordings.ts`): at most 6 files at once, 20 s each, one more try if the server does not answer. A missing or empty file counts as not recorded.

## Announcements

- **Further voices:** `voices.json` lists clips of other sets, such as Berlin U-Bahn, Hamburg U-Bahn and S-Bahn, metronom and regional trains, from the folders `DB_DeutscheBahn`, `uestra_hannover`, `Hochbahn` and `S-Bahn Hamburg`. A clip is only listed when its text is certain: from a station number (EVA), a ril100 code, a station code of the Hochbahn, a text file of the set or a clear file name. Station recordings of Hamburg that say more than the name are marked "ausführlich", because the other words are not known. Every station recording of the voice "Ingrid" begins with the same gong and introduction, and "Endhaltestelle" marks its version for the last stop. Files with nothing but a number are left out, and copies between the sets are listed once. Sentences, random announcements and suggestions only use Blechelse.
- **Transcripts:** `catalogue.json` holds them. They come from the text list that lies in the set (`_info/2013_01_02_info.xls`) and were converted once, because the set has not changed since 2013.
- **Stations** have two files each, `ziele/variante1` and `ziele/variante2`. About nine of ten pairs are copies, the others have a longer name. Some files are empty, so the program tries the other one when both have the same text.
- **Failed recordings:** playing a block again retries it, at the earliest 10 seconds after it failed. The message that there is no sound only appears when no recording in use could be loaded. The French gong does not count, because it is no recording.
- **Pauses:** a block of its own for silence of 0.5, 1, 2 or 5 seconds, listed under "Pauses" for every voice and language. Its context menu changes the length. Translating keeps it, the board and the suggestions ignore it.
- **Gaps** between blocks (`timing.ts`) follow the sentence, for playback and export alike: 0.03 s inside a part, 0.18 s before a new part such as "über" or "Abfahrt", 0.45 s between sentences, 0.55 s after a gong and 1.8 s between announcements with "Play all". The silence inside the recordings is subtracted. A falling tone alone does not end a sentence, because the parts of a train number have it too. Next to a pause block there is no gap.
- **Rooms** (`acoustics/room.ts`): open platform (the default), station hall and underground station, or the plain recording. The voice goes through a horn loudspeaker (narrow band, slight distortion), further loudspeakers with a delay and a computed echo. Nothing is loaded for that. The choice is in `localStorage`.
- **Templates** (`templates/`): arriving, ready to depart, delay, other platform, cancelled, passing through and safety notice. The fields only offer what was recorded, and the sentences are built in German and translated like the random ones.
- **Languages:** stations without an English or French recording of their own use the German one.
- **French gong:** it is synthesised in the browser and not a recording.
- **Random announcements** follow real routes (`routes.ts`) with the stops in the right order, platforms 1 to 14 and reasons that fit. Long-distance trains have numbers of their line, regional trains are called by their line, such as RE 1, as in real stations. Sentences follow announcements that were quoted from stations where such quotes were found. There is no extra train and no "Willkommen in", because these older recordings do not fit the newer sentences. In French only routes to Paris and Brussels are used.
- **Suggestions** (`suggesting.ts`) use the same routes. Train, number, destination and stops that are already there decide which routes still fit. They offer the next blocks and whole endings.
- **Next block in place:** the first suggestion also stands faintly behind the last block. A click or Tab on the last block takes it, Escape hides it, so that Tab moves the focus again.
- **One input** searches the blocks while typing and builds the sentence on Enter. If the whole text matches no recording, the list shows matches for its last words.
- **Moving:** dragging moves one block, with Shift also all blocks after it. The bar above an announcement moves all of it, and Shift+Del deletes the announcement whose bar or block was used last.
- **Swapping:** the black triangle above a block lists other recordings of the same folder and language. For stations it starts with the stops of the routes, and typing searches all of them.
- **Context menus** exist for blocks on both sides, the bar above an announcement and the empty area. Nothing is only in a context menu that touch users need for building.
- **Background sounds** (`acoustics/scenes.ts`) are recordings of a station hall, an underground station and trains that arrive, depart or pass. The train follows 1.2 s after an announcement that says so. With "Play all" only the last announcement brings a train. Another announcement cancels a train that has not come yet, and Stop ends everything. Without the files the voice is heard as usual.
- **Saving and export:** saved announcements, the volume and the chosen room are only in `localStorage`. The WAV export is mixed in the browser.
- **Tips** (`tips.ts`) depend on what is in the building area.

## Live trains

Shows the next trains of a German station and announces them (`src/announcer/live`, `server`).

- **Source:** [DBF](https://dbf.finalrewind.org), which reads the live data of Deutsche Bahn. It needs no key. The API of Deutsche Bahn needs an account, and Transitous has fewer platforms and no reasons for delays. Transitous would be the choice for underground trains and buses.
- **Many stations at once** are too much for the public DBF. It is open source and could then run on our own server.
- **Announce by itself:** a train is announced one minute before it arrives, or two minutes before it leaves if it starts there. With "Delays and changes" (off at first), new cancellations, other platforms and delays of 5 minutes or more of the next 30 minutes are announced too, and again when a delay changes by 5 minutes. What is known when it is switched on is not read out.
- **Sentences** are built in German like the random ones and then translated. Delays are rounded, because recordings only exist in steps of 5 and 10 minutes. The texts for reasons are matched by words (`reasons.ts`), and a reason without a recording is left out. Stations opened after 2013 have no recording in Blechelse and stay silent, such as Hamburg Elbbrücken.
- **Times** are those of Berlin, whatever the clock of the visitor says.
- **Limits of the source:** 10 requests a minute for everybody together and one per station and minute. Our server sends at most 9 a minute, 4 of them for one visitor, one at a time, and only asks for a station again after 60 seconds. All visitors share the answers, which are only kept in memory. If the limit is reached or DBF fails, an answer of up to 10 minutes is shown with its time. After 403 or 429 it pauses as long as DBF asks for, at most an hour.
- **Request:** `GET /api/live-trains/8002548`. The number is the EVA number of a German station, so nothing a visitor types reaches DBF. The search for stations never leaves the browser.
