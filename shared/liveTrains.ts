export interface LiveTime {
  scheduled: string;
  delay_minutes: number | null;
}

export interface LiveStop {
  name: string;
  is_cancelled: boolean;
}

export interface LiveTrain {
  name: string;
  number: string;
  destination: string;
  via: string[];
  stops: LiveStop[];
  arrival: LiveTime | null;
  departure: LiveTime | null;
  scheduled_platform: string | null;
  platform: string | null;
  is_cancelled: boolean;
  reasons: string[];
}

export interface LiveTrainsAnswer {
  station: number;
  seconds_old: number;
  trains: LiveTrain[];
}
