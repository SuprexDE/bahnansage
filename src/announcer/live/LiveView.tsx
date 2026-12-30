import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { enterFullScreen } from "../../ui/fullScreen";
import { openContextMenu } from "../../ui/openMenu";
import { LanguageSwitch } from "../BlockBox";
import { SplitFlapBoard } from "../board/SplitFlapBoard";
import {
  clipAt,
  sentenceLanguages,
  shortNames,
  type Language,
} from "../catalogue";
import type { Block } from "../model";
import type { AnnouncementPlayer, PlayerState } from "../player";
import { DepartureBoard } from "../departures/DepartureBoard";
import { SoundProblem } from "../SoundProblem";
import { keepStation, loadStation } from "../storage";
import { useStable } from "../useStable";
import { liveAnnouncement } from "./sentences";
import { StationPicker } from "./StationPicker";
import { nameOfStation, nearestStation } from "./stations";
import { TrainRow } from "./TrainRow";
import {
  berlinMinute,
  Hearing,
  keyOf,
  kindFor,
  shownTrains,
  waitingFor,
  type News,
} from "./trains";
import { useLiveTrains } from "./useLiveTrains";
import "./live.css";

const stepMs = 2000;
const noBlocks: readonly Block[] = [];

function stationNameOf(file: string): string | null {
  const clip = clipAt("dt", shortNames, file);
  return clip === null ? null : nameOfStation(clip);
}

function firstStation(): string {
  const kept = loadStation();
  return kept !== null && stationNameOf(kept) !== null ? kept : nearestStation;
}

interface LiveViewProps {
  player: AnnouncementPlayer;
  state: PlayerState;
  language: Language;
  isFolded: boolean;
  onLanguage: (language: Language) => void;
  onEdit: (blocks: Block[]) => void;
  onFold: () => void;
}

export function LiveView({
  player,
  state,
  language,
  isFolded,
  onLanguage,
  onEdit,
  onFold,
}: LiveViewProps) {
  const [station, setStation] = useState(firstStation);
  const [withNews, setWithNews] = useState(false);
  const [withCityTrains, setWithCityTrains] = useState(true);
  const [minute, setMinute] = useState(() => berlinMinute(new Date()));
  const [spoken, setSpoken] = useState({
    blocks: noBlocks,
    language,
    train: "",
  });
  const [isBoardOpen, setBoardOpen] = useState(false);
  const hearing = useRef<Hearing | null>(null);
  const isAutomatic = state.isStationOpen;
  const stationName = stationNameOf(station) ?? station;
  const { trains, loadedAt, error } = useLiveTrains(station, isAutomatic);
  const shown = useMemo(
    () => shownTrains(trains ?? [], minute, withCityTrains),
    [trains, minute, withCityTrains],
  );

  const waiting =
    isAutomatic && !state.isPlaying ? waitingFor(shown, minute) : null;
  const announcementOf = ({ train, kind }: News) =>
    liveAnnouncement(train, kind, stationName, language);
  const newsNow = (train: LiveTrain): News => ({
    train,
    kind: kindFor(train, minute),
  });
  const announce = (news: News) => {
    const blocks = announcementOf(news);
    setSpoken({ blocks, language, train: keyOf(news.train) });
    void player.play(blocks);
  };
  const announceNext = () => {
    if (trains === null) {
      return;
    }
    const isNew = hearing.current === null;
    const heard = (hearing.current ??= new Hearing());
    const now = berlinMinute(new Date());
    if (isNew) {
      heard.skipDue(trains, now);
    }
    if (isNew || !withNews) {
      heard.skipNews(trains);
    }
    const news = heard.nextArrival(shown, now) ?? heard.nextNews(shown, now);
    if (news !== null) {
      heard.remember(news);
      announce(news);
    }
  };
  const { step } = useStable({
    step: () => {
      setMinute(berlinMinute(new Date()));
      const { isStationOpen, isPlaying } = player.state();
      if (isStationOpen && !isPlaying) {
        announceNext();
      }
    },
  });
  useEffect(() => {
    const stepping = setInterval(step, stepMs);
    return () => {
      clearInterval(stepping);
      player.stop();
    };
  }, [step, player]);

  const pickStation = (file: string) => {
    player.stop();
    hearing.current = null;
    keepStation(file);
    setStation(file);
    if (isAutomatic) {
      player.openStation();
    }
  };
  const toggleAutomatic = () => {
    if (isAutomatic) {
      player.stop();
    } else {
      hearing.current = null;
      player.openStation();
      announceNext();
    }
  };
  const showMenu = (event: MouseEvent, train: LiveTrain) => {
    openContextMenu(event, [
      {
        label: "Announce",
        bold: true,
        onClick: () => {
          announce(newsNow(train));
        },
      },
      {
        label: "Change it in the building area",
        onClick: () => {
          onEdit(announcementOf(newsNow(train)));
        },
      },
    ]);
  };

  return (
    <div className="ab-live">
      <div className="ab-live-bar">
        <LanguageSwitch
          label="Language"
          offered={sentenceLanguages}
          value={language}
          onChange={onLanguage}
        />
        <StationPicker name={stationName} onPick={pickStation} />
        <label>
          <input
            type="checkbox"
            checked={withCityTrains}
            onChange={({ target }) => {
              setWithCityTrains(target.checked);
              hearing.current?.skipNews(trains ?? []);
            }}
          />
          S-Bahn
        </label>
        <label title="Also announce new delays, other platforms and cancellations">
          <input
            type="checkbox"
            checked={withNews}
            onChange={({ target }) => {
              setWithNews(target.checked);
            }}
          />
          Delays and changes
        </label>
        <button
          type="button"
          className="ab-button"
          aria-pressed={isAutomatic}
          onClick={toggleAutomatic}
        >
          Announce by itself
        </button>
        <button
          type="button"
          className="ab-button"
          title="A departure board for the whole screen"
          onClick={() => {
            setBoardOpen(true);
            void enterFullScreen();
          }}
        >
          Full screen
        </button>
      </div>
      {isBoardOpen && (
        <DepartureBoard
          trains={shown}
          stationName={stationName}
          language={language}
          minute={minute}
          announced={state.isPlaying ? spoken.train : null}
          isAutomatic={isAutomatic}
          message={error === null ? waiting : `No new train data: ${error}`}
          hasProblem={error !== null}
          onAutomatic={toggleAutomatic}
          onClose={() => {
            setBoardOpen(false);
          }}
        />
      )}
      <SplitFlapBoard
        blocks={spoken.blocks}
        language={spoken.language}
        playing={state.playing}
        isOnAir={state.isPlaying}
        fault={state.fault}
        level={player.level}
        isFolded={isFolded}
        onFold={onFold}
      />
      <SoundProblem player={player} state={state} />
      {waiting !== null && (
        <p className="ab-live-waiting" role="status">
          {waiting}
        </p>
      )}
      {error !== null && (
        <div className="ab-problem" role="alert">
          <span>{`No new train data: ${error}`}</span>
        </div>
      )}
      <div className="ab-live-trains">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Train</th>
              <th>To</th>
              <th>Platform</th>
              <th aria-label="Announce" />
            </tr>
          </thead>
          <tbody>
            {shown.map((train) => (
              <TrainRow
                key={`${keyOf(train)} ${train.destination}`}
                train={train}
                stationName={stationName}
                onAnnounce={(announced) => {
                  announce(newsNow(announced));
                }}
                onMenu={showMenu}
              />
            ))}
          </tbody>
        </table>
        {shown.length === 0 && error === null && (
          <p>
            {trains === null
              ? "Loading the trains…"
              : "No trains in the next minutes."}
          </p>
        )}
      </div>
      <p className="ab-live-source">
        {loadedAt > 0 &&
          `As of ${new Date(loadedAt).toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin" })}. `}
        Live data of Deutsche Bahn from{" "}
        <a
          href="https://dbf.finalrewind.org/"
          target="_blank"
          rel="noopener noreferrer"
        >
          DBF
        </a>
      </p>
    </div>
  );
}
