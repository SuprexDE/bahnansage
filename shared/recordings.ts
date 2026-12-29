export const largestRecording = 4 * 1024 * 1024;
export const longestClipKey = 200;
export const ownFolder = "own";

export interface FoundSet {
  voice: string | null;
  areThere: boolean;
  except: string[];
}

export interface OwnClip {
  path: string;
  group: string;
  text: string;
}

export interface OwnVoice {
  name: string;
  folder: string;
  clips: OwnClip[];
}

export interface FoundRecordings {
  sets: FoundSet[];
  own: OwnVoice[];
}
