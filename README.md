# Station Announcer

Build your own railway announcements from real recordings. Every recording is a block. Blocks click together into sentences, in German, English and French.

- Write a sentence and turn it into blocks, use a template, or take a random announcement on a real route
- See the next trains of a German station and have them announced
- Choose where the loudspeakers hang: open platform, station hall or underground station
- Export an announcement as WAV

An independent hobby project, not affiliated with Deutsche Bahn or any other railway company.

## Recordings

The recordings are not part of this repository. They are files on your own server, in one folder with these subfolders:

| Folder            | Content                                               |
| ----------------- | ----------------------------------------------------- |
| `blechelse`       | DB Sprachbausteine 3.1, with `dt`, `en`, `fr`, `gong` |
| `DB_DeutscheBahn` | Regional trains, Berlin U-Bahn, metronom and more     |
| `uestra_hannover` | Hannover trams                                        |
| `Hochbahn`        | Hamburg U-Bahn                                        |
| `S-Bahn Hamburg`  | S-Bahn Hamburg                                        |
| `oebb`            | Trains in Austria, all files in one folder            |
| `sound-effects`   | Background sounds, with the folder `Vol 4`            |

Only `blechelse` is needed. Without another folder, the blocks of its voices stay silent. Upper and lower case matter.

Check a folder for missing files:

```sh
npm run check:recordings -- /path/to/recordings
```

## Run it on a server

```sh
cp .env.example .env
docker compose up -d --build
```

Set `RECORDINGS_DIR` and `SITE_URL`, the public address, in `.env` first. Without `SITE_URL` search engines are asked not to list the website. After changing it, build again. The folder and its files have to be readable for everybody, because nginx runs without root. The website then listens on `127.0.0.1:8090`. Put your own reverse proxy with HTTPS in front of it. It must set `X-Forwarded-For` itself, because visitors are told apart by it.

### With the images from GitHub

GitHub builds both images after every push to `main` and once a week. Set `SITE_URL` as a variable of the repository first (Settings, Secrets and variables, Actions, Variables), because the address is built into the website. After changing it, start the workflow "Images" by hand on the Actions page. Then set these in `.env` on the server:

```sh
IMAGES=ghcr.io/YOUR_NAME/station-announcer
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

`npm run dev` takes the recordings from `RECORDINGS_URL`, by default `http://127.0.0.1:8090`.

Before pushing:

```sh
npm run format
npm run lint
npm run typecheck
```

`npm run check:dependencies` looks for known vulnerabilities and wrong signatures.
