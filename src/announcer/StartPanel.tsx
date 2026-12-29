import { Icon } from "./glyphs";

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
          <Icon name="random" size={34} />
          <b>Surprise me</b>
          <span>A random announcement</span>
        </button>
        <button type="button" onClick={live}>
          <Icon name="live" size={34} />
          <b>Live trains</b>
          <span>What is coming right now</span>
        </button>
        <button type="button" onClick={write}>
          <Icon name="write" size={34} />
          <b>Write it</b>
          <span>Type a sentence</span>
        </button>
        <button type="button" onClick={example}>
          <Icon name="play" size={34} />
          <b>Show me</b>
          <span>An example to change</span>
        </button>
      </div>
      <p>Or drag in a block from the list.</p>
      <p className="ab-independent">
        An independent hobby project, not affiliated with any railway company.
      </p>
    </div>
  );
}
