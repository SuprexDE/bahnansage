import type { Language } from "./catalogue";

export interface Route {
  train: string;
  numbers: readonly [lowest: number, highest: number];
  stops: readonly string[];
  isFrench?: boolean;
}

const aachen = "8000001";
const augsburg = "8000013";
const basel = "8500010";
const berlin = "8011160";
const bielefeld = "8000036";
const bonn = "8000044";
const braunschweig = "8000049";
const bremen = "8000050";
const brussels = "8800003";
const cologne = "8000207";
const dortmund = "8000080";
const dresden = "8010085";
const duisburg = "8000086";
const dusseldorf = "8000085";
const erfurt = "8010101";
const essen = "8000098";
const frankfurt = "8000105";
const frankfurtAirport = "8070003";
const fulda = "8000115";
const gottingen = "8000128";
const halle = "8010159";
const hamburg = "8002549";
const hanover = "8000152";
const ingolstadt = "8000183";
const innsbruck = "8100108";
const kaiserslautern = "8000189";
const karlsruhe = "8000191";
const kassel = "8003200";
const kiel = "8000199";
const koblenz = "8000206";
const leipzig = "8010205";
const magdeburg = "8010224";
const mainz = "8000240";
const mannheim = "8000244";
const munich = "8000261";
const munster = "8000263";
const nuremberg = "8000284";
const osnabruck = "8000294";
const saarbrucken = "8000323";
const salzburg = "8100002";
const spandau = "8010404";
const stuttgart = "8000096";
const ulm = "8000170";
const utrecht = "8400621";
const amsterdam = "8400058";
const wurzburg = "8000260";
const zurich = "8503000";
const paris = "8700011";

const routes: readonly Route[] = [
  {
    train: "ice",
    numbers: [580, 589],
    stops: [hamburg, hanover, gottingen, kassel, fulda, wurzburg, munich],
  },
  {
    train: "ice",
    numbers: [70, 79],
    stops: [hamburg, hanover, gottingen, frankfurt, mannheim, karlsruhe, basel],
  },
  {
    train: "ice",
    numbers: [540, 559],
    stops: [cologne, dusseldorf, dortmund, bielefeld, hanover, spandau, berlin],
  },
  {
    train: "ice",
    numbers: [620, 629],
    stops: [
      dortmund,
      essen,
      duisburg,
      dusseldorf,
      cologne,
      frankfurt,
      wurzburg,
      nuremberg,
      munich,
    ],
  },
  {
    train: "ice",
    numbers: [510, 519],
    stops: [
      dortmund,
      cologne,
      frankfurtAirport,
      mannheim,
      stuttgart,
      ulm,
      augsburg,
      munich,
    ],
  },
  {
    train: "ice",
    numbers: [1500, 1519],
    stops: [berlin, leipzig, erfurt, nuremberg, ingolstadt, munich],
  },
  {
    train: "ice",
    numbers: [1550, 1559],
    stops: [dresden, leipzig, erfurt, fulda, frankfurt, mainz],
  },
  {
    train: "ice",
    numbers: [120, 129],
    stops: [
      frankfurt,
      frankfurtAirport,
      cologne,
      dusseldorf,
      duisburg,
      utrecht,
      amsterdam,
    ],
  },
  {
    train: "ice",
    numbers: [10, 19],
    stops: [frankfurt, frankfurtAirport, cologne, aachen, brussels],
    isFrench: true,
  },
  {
    train: "ice",
    numbers: [9550, 9559],
    stops: [frankfurt, mannheim, kaiserslautern, saarbrucken, paris],
    isFrench: true,
  },
  {
    train: "ic",
    numbers: [2310, 2329],
    stops: [
      hamburg,
      bremen,
      osnabruck,
      munster,
      dortmund,
      cologne,
      bonn,
      koblenz,
      mainz,
    ],
  },
  {
    train: "ic",
    numbers: [2440, 2449],
    stops: [
      cologne,
      dortmund,
      bielefeld,
      hanover,
      braunschweig,
      magdeburg,
      halle,
      leipzig,
      dresden,
    ],
  },
  {
    train: "ec",
    numbers: [110, 119],
    stops: [frankfurt, mannheim, stuttgart, ulm, augsburg, munich, salzburg],
  },
  {
    train: "ec",
    numbers: [6, 9],
    stops: [
      hamburg,
      bremen,
      munster,
      dortmund,
      cologne,
      bonn,
      koblenz,
      mannheim,
      basel,
      zurich,
    ],
  },
  {
    train: "ec",
    numbers: [80, 89],
    stops: [munich, innsbruck],
  },
  {
    train: "re",
    numbers: [1, 1],
    stops: [aachen, cologne, dusseldorf, duisburg, essen, dortmund],
  },
  {
    train: "re",
    numbers: [70, 70],
    stops: [hamburg, kiel],
  },
  {
    train: "re",
    numbers: [1, 1],
    stops: [munich, ingolstadt, nuremberg],
  },
];

export function routesFor(language: Language): readonly Route[] {
  return language === "fr"
    ? routes.filter(({ isFrench }) => isFrench === true)
    : routes;
}

export interface Trip {
  route: Route;
  stops: readonly string[];
}

export function tripsOf(routes: readonly Route[]): Trip[] {
  return routes.flatMap((route) => [
    { route, stops: route.stops },
    { route, stops: route.stops.toReversed() },
  ]);
}

const knownStops = new Set(routes.flatMap(({ stops }) => stops));

export function isKnownStop(file: string): boolean {
  return knownStops.has(file);
}
