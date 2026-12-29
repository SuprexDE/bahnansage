import { canAnnounce, canBeRandom, hasRecordings } from "./catalogue";
import { Icon } from "./glyphs";

export interface StartActions {
  random: () => void;
  write: () => void;
  example: () => void;
  live: () => void;
}

function NoRecordings() {
  return (
    <div className="ab-start">
      <h2>There are no recordings yet</h2>
      <p>
        Put your sound files on the server, into the folder with the recordings:
      </p>
      <p>
        <code>own / My voice / stations / Main station.wav</code>
      </p>
      <p>
        The file name becomes the text on the block. Then load this page again.
      </p>
    </div>
  );
}

export function StartPanel({ random, write, example, live }: StartActions) {
  if (!hasRecordings) {
    return <NoRecordings />;
  }
  return (
    <div className="ab-start">
      <h2>What should be announced?</h2>
      <div>
        {canBeRandom && (
          <button type="button" onClick={random}>
            <Icon name="random" size={34} />
            <b>Surprise me</b>
            <span>A random announcement</span>
          </button>
        )}
        {canAnnounce && (
          <button type="button" onClick={live}>
            <Icon name="live" size={34} />
            <b>Live trains</b>
            <span>What is coming right now</span>
          </button>
        )}
        <button type="button" onClick={write}>
          <Icon name="write" size={34} />
          <b>Write it</b>
          <span>Type a sentence</span>
        </button>
        {canAnnounce && (
          <button type="button" onClick={example}>
            <Icon name="play" size={34} />
            <b>Show me</b>
            <span>An example to change</span>
          </button>
        )}
      </div>
      <p>Or drag in a block from the list.</p>
      <p className="ab-independent">
        Build your own German railway announcements (Bahnhofsansagen,
        Zugansagen) from real recordings and export them as WAV.{" "}
        <a href="/bahnhofsansagen.html" hrefLang="de" lang="de">
          Auf Deutsch
        </a>
      </p>
      <p className="ab-independent">
        An independent hobby project, not affiliated with any railway company.
      </p>
    </div>
  );
}
