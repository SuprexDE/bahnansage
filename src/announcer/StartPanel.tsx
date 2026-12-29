export interface StartActions {
  random: () => void;
  write: () => void;
  example: () => void;
  live: () => void;
}

export function StartPanel({ random, write, example, live }: StartActions) {
  return (
    <div className="ab-start">
      <h2>What should be announced?</h2>
      <div>
        <button type="button" onClick={random}>
          <b>Surprise me</b>
          <span>A random announcement</span>
        </button>
        <button type="button" onClick={live}>
          <b>Live trains</b>
          <span>What is coming right now</span>
        </button>
        <button type="button" onClick={write}>
          <b>Write it</b>
          <span>Type a sentence</span>
        </button>
        <button type="button" onClick={example}>
          <b>Show me</b>
          <span>An example to change</span>
        </button>
      </div>
      <p>Or drag in a word from the columns below.</p>
      <p className="ab-independent">
        Station Announcer is an independent hobby project, not affiliated with
        any railway company.
      </p>
    </div>
  );
}
