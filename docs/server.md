# Run it on a server

```sh
git clone https://github.com/SuprexDE/bahnansage.git
cd bahnansage
cp .env.example .env
mkdir -p recordings/own
```

## Settings

Change them in `.env`:

- **`RECORDINGS_DIR`:** the folder with the recordings, by default `recordings`.
- **`LISTEN`:** the address of the website, by default `127.0.0.1:8090`.
- **`SITE_URL`:** the public address. Without it search engines are asked not to list the website. It is built into the website, so build again after changing it.
- **`IMAGES` and `VERSION`:** which images to use, see below.

Then build and start it:

```sh
docker compose up -d --build
```

Put your own reverse proxy with HTTPS in front of it. It must set `X-Forwarded-For` itself, because visitors are told apart by it.

## Before you make it public

- **Recordings:** only publish recordings you are allowed to publish.

## Ready-made images

Every release has two images on GitHub, `website` and `live-trains`. Those of this repository are built for bahnansage.de: search engines are told that this is the original address. For a website of your own that should be found, build it yourself, or fork the repository, set `SITE_URL` as a variable of the fork (Settings, Secrets and variables, Actions, Variables) and use its images:

```sh
IMAGES=ghcr.io/YOUR_NAME/bahnansage
VERSION=1.0
```

The name is in lower case. To start or update:

```sh
git pull
docker compose pull
docker compose up -d --no-build
```

| `VERSION` | What you get                        |
| --------- | ----------------------------------- |
| `1.0.0`   | exactly this release                |
| `1.0`     | the newest release with only fixes  |
| `latest`  | the newest release                  |
| `main`    | the newest commit, not released yet |

To go back, set `VERSION` to an older release. While a package is private, log in once with a personal access token (classic) that only has the scope `read:packages`: `docker login ghcr.io -u YOUR_NAME`.
