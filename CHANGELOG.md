# Changes

## Unreleased

- The search understands other spellings: "Muenchen" finds "München", "Sankt Pauli" finds "St. Pauli", "Bhf" finds "Bahnhof", and "badhomburg" finds "Bad Homburg"
- If nothing fits, the search shows blocks that are spelled similarly, so "Hamurg" finds Hamburg. The same goes for the stations of the live trains and templates
- Better order of the hits: whole words come before longer ones, and "Uhr" shows the times before the station with this code

## 1.4.0

- The search finds blocks of all voices, whichever voice is chosen. Choosing a voice shows its blocks again
- The search also finds parts of words, such as "Alarm" in "Feueralarm"
- The search shows blocks of one voice that look the same only once
- Copy, cut, paste and duplicate are also in the menus of a block and of an announcement. The bar above an announcement has a button to duplicate it, a click on the bar selects all of it, and Ctrl/Cmd+C also copies from the list of blocks
- Choosing a faulty loudspeaker during an announcement changes its sound at once. Before, a megaphone sounded like the plain recording until the next announcement
- Single blocks are heard through the faulty loudspeaker too
- Written sentences use the blocks of all voices where the station voice has no recording
- Remarks run along the upper edge of the LCD display of the track
- The monitor of the track uses Bahnschrift where it is installed

## 1.3.0

- New voice "Berlin bus" with 3,071 stops and 92 announcements
- Voices can have a volume of their own, so that the buses are as loud as the Berlin U-Bahn
- The full-screen departure board looks like the blue displays of German stations: the older ones with LCD or the new ones with LED in the hall, and two kinds of displays at the track. They replace the split-flap board on the whole screen
- A ring and a blinking dot mark trains that leave soon, like on the new displays in the hall

## 1.2.0

- The GitHub link leads to the project
- The doors of the trains in the background close with a signal
- Loudspeakers can be faulty: too loud, half broken, a loose headphone plug, a megaphone, or the computer hangs
- A loudspeaker on the wall talks along on the board, in place of the VU meter
- Gongs inside recordings are blocks of their own, and stations and notices start with the speech
- The trams of Hannover are gone, because they were recorded outdoors with a lot of noise
- The male train voice also has the special announcements of the S-Bahn Rhein-Main
- "Nächster Halt", station, lines to change to and last stop are blocks of their own for metronom and both voices of the Hamburg U-Bahn
- The voices of trains and stations have the names of their speakers, and the English train recordings are one voice
- The list only shows voices that speak the chosen language, the largest first
- U-Bahn München is a known set, with German and English blocks
- The voice "Start" is gone, because it only had 11 stations

## 1.1.0

- The recordings of the male train voice are one voice in the list, and each text is only offered once

## 1.0.1

- The code is available under the MIT license

## 1.0.0

The first release.

- Build announcements from blocks, by sentence, template or at random, in German, English and French
- Live trains of German stations with delays, reasons and cancelled stops, and a split-flap board on the whole screen
- Voices from stations, trains and underground lines, with all recordings of the male train voice together
- Your own recordings as voices, without building anything
- Rooms and background sounds, saved announcements and export as WAV
