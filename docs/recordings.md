# Recordings

The recordings are not part of the project. Put your own files or known sets into `recordings`.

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

| Folder              | Content                                                     |
| ------------------- | ----------------------------------------------------------- |
| `blechelse`         | DB Sprachbausteine 3.1, with `dt`, `en`, `fr`, `gong`       |
| `DB_DeutscheBahn`   | Regional trains, Berlin U-Bahn and buses, metronom and more |
| `Hochbahn`          | Hamburg U-Bahn                                              |
| `S-Bahn Hamburg`    | S-Bahn Hamburg                                              |
| `S-Bahn Rhein-Main` | Special announcements of the S-Bahn Rhein-Main              |
| `U-Bahn München`    | U-Bahn München, cut into blocks                             |
| `oebb`              | Trains in Austria, all files in one folder                  |
| `sound-effects`     | Background sounds, with the folder `Vol 4`                  |

See what was found, what is missing and which files cannot be used:

```sh
docker compose exec live-trains node scripts/checkRecordings.ts
```
