import type { AnnouncementPlayer, PlayerState } from "./player";

const problems = {
  offline:
    "No sound at the moment: the server with the recordings does not answer.",
  unreadable: "No sound at the moment: the recordings could not be loaded.",
};

interface SoundProblemProps {
  player: AnnouncementPlayer;
  state: PlayerState;
}

export function SoundProblem({ player, state }: SoundProblemProps) {
  if (state.problem === null) {
    return null;
  }
  return (
    <div className="ab-problem" role="alert">
      <span>{problems[state.problem]}</span>
      <button
        type="button"
        className="ab-button"
        onClick={() => {
          player.retry();
        }}
      >
        Try again
      </button>
    </div>
  );
}
