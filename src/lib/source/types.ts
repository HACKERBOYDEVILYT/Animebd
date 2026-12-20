export type MbImage = {
  url?: string;
  width?: number;
  height?: number;
  size?: number;
};

export type MbSubject = {
  subjectId: string;
  subjectType: number;
  title: string;
  description?: string;
  releaseDate?: string;
  duration?: number;
  genre?: string;
  cover?: MbImage;
  countryName?: string;
  imdbRatingValue?: string | number;
  subtitles?: string;
  detailPath?: string;
  [key: string]: unknown;
};

export type MbSeasonResource = {
  se: number;
  maxEp: number;
  allEp?: string;
  resolutions?: { resolution: number; epNum: number }[];
};

export type MbDetailResponse = {
  subject: MbSubject;
  stars?: unknown[];
  resource?: {
    seasons?: MbSeasonResource[];
    source?: string;
    uploadBy?: string;
  };
  postList?: { pager?: unknown; items?: unknown[] };
  isForbid?: boolean;
  [key: string]: unknown;
};

export type MbListItem = {
  subjectId: string;
  subjectType: number;
  title: string;
  description?: string;
  releaseDate?: string;
  duration?: number;
  genre?: string;
  cover?: MbImage;
  detailPath?: string;
  [key: string]: unknown;
};

export type MbPaged<T> = {
  pager?: {
    hasMore?: boolean;
    nextPage?: string;
    page?: string;
    perPage?: string;
    totalCount?: number;
  };
  items?: T[];
};

export type MbStream = {
  url?: string;
  resolution?: number;
  quality?: string;
  codec?: string;
  format?: string;
  size?: number;
  [key: string]: unknown;
};

export type MbPlayResponse = {
  streams?: MbStream[];
  hls?: MbStream[];
  dash?: MbStream[];
  hasResource?: boolean;
  freeNum?: number;
  limited?: boolean;
  limitedCode?: string;
  vipLocked?: boolean;
  playConfig?: { adFree?: boolean; maxResolution?: number };
  [key: string]: unknown;
};

export type MbHomeResponse = {
  platformList?: { name: string; uploadBy?: string }[];
  operatingList?: {
    type?: string;
    position?: number;
    title?: string;
    subjects?: MbListItem[];
    banner?: {
      items?: {
        subjectId?: string;
        detailPath?: string;
        title?: string;
        subject?: MbListItem;
      }[];
    };
    customData?: { items?: MbListItem[] };
  }[];
  [key: string]: unknown;
};

export type NormalizedTitle = {
  remoteId: string;
  remotePath: string | null;
  name: string;
  originalName: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  year: number | null;
  runtimeMin: number | null;
  rating: number | null;
  country: string | null;
  type: "MOVIE" | "SERIES" | "ANIME" | "OTHER";
  isAdult: boolean;
  genres: string[];
};

export type NormalizedSeason = {
  season: number;
  episodes: NormalizedEpisode[];
};

export type NormalizedEpisode = {
  episode: number;
  name: string | null;
  durationSec: number | null;
  resolutions: number[];
};

export type NormalizedStream = {
  url: string;
  quality: string | null;
  codec: string | null;
  format: "hls" | "mp4" | "dash";
  origin: string | null;
};

export type SourceConfig = {
  id?: string;
  slug: string;
  name: string;
  baseUrl: string;
  apiPrefix: string;
  lang: string;
  timezone: string;
};
