# Development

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

## Versions

Versions follow [Semantic Versioning](https://semver.org): the last number for fixes, the middle one for new features, the first one if a server has to be changed for the update.

To release a version, write its changes into `CHANGELOG.md`, commit, and run:

```sh
npm version 1.1.0 -m "Release %s"
git push --follow-tags
```

GitHub then checks and builds it, publishes the images with this version and creates the release with the text from the changelog.
