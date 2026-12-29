# Bahnansage

Build your own railway announcements from real recordings. Every recording is a block. Blocks click together into sentences, in German, English and French.

- Write a sentence and turn it into blocks, use a template, or take a random announcement on a real route
- See the next trains of a German station and have them announced
- Choose where the loudspeakers hang: open platform, station hall or underground station
- Export an announcement as WAV

An independent hobby project, not affiliated with Deutsche Bahn or any other railway company.

## Start

Needs Docker.

```sh
git clone https://github.com/SuprexDE/bahnansage.git
cd bahnansage
mkdir -p recordings/own
docker compose up -d --build
```

Then open http://127.0.0.1:8090. The recordings are not part of this repository, so the list of blocks is empty at first. Add your own:

## Your own recordings

Every folder in `recordings/own` is a voice, and every sound file in it is a block. The name of the file is the text on the block:

```text
recordings/own/
  My tram/
    phrases/Next stop.wav
    stations/Main station.mp3
    stations/Town hall.mp3
    gongs/Gong.wav
```

Put every file into the folder of a voice, not directly into `own`. Load the page again after about 15 seconds. Nothing has to be built or started again.

- **Kinds:** `phrases`, `stations`, `trains`, `numbers`, `times`, `delays`, `reasons`, `notices` and `gongs`. They decide the colour and the category of a block. Everything else counts as a phrase.
- **Files:** WAV, MP3, OGG, Opus, M4A, AAC or FLAC, up to 4 MB each and 10,000 altogether. Not every browser plays every format, WAV and MP3 always work.
- **Files with codes as names:** put a file `texts.txt` into the folder of the voice, with one line for each file:

  ```text
  stations/0815.wav = Main station
  phrases/tn.wav = Next stop
  ```

- **Readable files:** the folder and its files have to be readable for everybody, because the containers run without root: `chmod -R a+rX recordings`.
- **Rights:** only publish recordings you are allowed to publish.

With recordings of your own you can put blocks together, write sentences, save and export. "Random" works too: it picks a station or a notice, and adds phrases that start with `Nächster Halt`, `Ausstieg`, `Next stop` or `Exit` and gongs with `Gong` or `Jingle` in their name. Random station announcements with trains and times, templates, live trains, suggestions and translations need the DB set `blechelse` below, because they follow its sentences. Only the template "On board in Austria" needs `oebb` instead.

## Known sets

The program knows the texts of these sets. Put a set into `recordings` under exactly this name, upper and lower case matter. All of them are optional, and the website only shows what is there:

| Folder            | Content                                               |
| ----------------- | ----------------------------------------------------- |
| `blechelse`       | DB Sprachbausteine 3.1, with `dt`, `en`, `fr`, `gong` |
| `DB_DeutscheBahn` | Regional trains, Berlin U-Bahn, metronom and more     |
| `uestra_hannover` | Hannover trams                                        |
| `Hochbahn`        | Hamburg U-Bahn                                        |
| `S-Bahn Hamburg`  | S-Bahn Hamburg                                        |
| `oebb`            | Trains in Austria, all files in one folder            |
| `sound-effects`   | Background sounds, with the folder `Vol 4`            |

See what was found, what is missing and which files cannot be used:

```sh
docker compose exec live-trains node scripts/checkRecordings.ts
```

## Run it on a server

Start it as above. For other settings copy `.env.example` to `.env` and change it first:

- **`RECORDINGS_DIR`:** the folder with the recordings, by default `recordings`.
- **`LISTEN`:** the address of the website, by default `127.0.0.1:8090`.
- **`SITE_URL`:** the public address. Without it search engines are asked not to list the website. After changing it, build again.

Put your own reverse proxy with HTTPS in front of it. It must set `X-Forwarded-For` itself, because visitors are told apart by it.

### With the images from GitHub

GitHub builds both images after every push to `main` and once a week. Set `SITE_URL` as a variable of the repository first (Settings, Secrets and variables, Actions, Variables), because the address is built into the website. After changing it, start the workflow "Images" by hand on the Actions page. Then set these in `.env` on the server:

```sh
IMAGES=ghcr.io/YOUR_NAME/bahnansage
VERSION=main
```

The name is in lower case. While the repository is private, log in once with a personal access token (classic) that only has the scope `read:packages`, as the newer tokens do not work there: `docker login ghcr.io -u YOUR_NAME`. To start or update:

```sh
git pull
docker compose pull
docker compose up -d --no-build
```

To go back to an older version, set `VERSION` to its full tag. The tags are listed under Packages on GitHub and begin with the ID of the commit. Commits pushed in quick succession may have no images of their own.

## Develop

Needs Node 26.

```sh
npm ci
npm run server
npm run dev
```

`npm run dev` takes the recordings from `RECORDINGS_URL`, by default `http://127.0.0.1:8090`, which is the address of the containers. `npm run server` looks for them in `RECORDINGS_DIR`, by default `recordings`. Both should be the same folder. Without Docker, `npm run check:recordings -- /path/to/recordings` checks a folder.

Before pushing:

```sh
npm run format
npm run lint
npm run typecheck
```

`npm run check:dependencies` looks for known vulnerabilities and wrong signatures.
