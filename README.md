# Bahnansage

Build your own German railway announcements from real recordings.

**[bahnansage.de](https://bahnansage.de)** | [Auf Deutsch](https://bahnansage.de/bahnhofsansagen.html) | [Changes](CHANGELOG.md)

![The program with two announcements made of coloured blocks below a split-flap display](docs/images/program.jpg)

Every recording is a block, and blocks click together into sentences.

- **Write a sentence** and turn it into blocks, use a template, or take a random announcement on a real route
- **Hear live trains:** the next departures of a German station, with delays, reasons and cancelled stops
- **German, English and French**, and a click translates an announcement
- **Many voices:** stations, trains, underground lines, and your own recordings
- **Sounds like a station:** open platform, station hall or underground station
- **Export** an announcement as WAV

![Blue departure board of a station hall on the whole screen](docs/images/board.jpg)

## Start

Needs Docker.

```sh
git clone https://github.com/SuprexDE/bahnansage.git
cd bahnansage
mkdir -p recordings/own
docker compose up -d --build
```

Then open http://127.0.0.1:8090.

**The recordings are not part of this repository**, so the list of blocks is empty at first. Add your own, and the name of the file becomes the text on the block:

```text
recordings/own/
  My tram/
    phrases/Next stop.wav
    stations/Main station.mp3
    gongs/Gong.wav
```

Load the page again after about 15 seconds. Nothing has to be built or started again.

## More

- [Recordings](docs/recordings.md): your own voices and the sets the program knows
- [Run it on a server](docs/server.md): settings, images and updates
- [Development](docs/development.md): run it without Docker, release a version
- [Architecture](docs/architecture.md): how it works and why

## Good to know

An independent hobby project, not affiliated with Deutsche Bahn or any other railway company. The announcements are not passenger information. Recordings and trademarks belong to their owners. The live data comes from [DBF](https://dbf.finalrewind.org).

## License

The code is available under the [MIT license](LICENSE). This does not cover recordings, which are not part of this repository.
