export const DEFAULT_SETTINGS = {
  siteName: "AniBox",
  tagline: "Stream everything. Own nothing.",
  adultEnabled: true,
  adultPasswordProtected: false,
  commentsEnabled: true,
  registrationOpen: true,
  importIntervalMinutes: 30,
  healthCheckIntervalMinutes: 15,
  deadlinkIntervalMinutes: 360,
  autoPublish: true,
  posterCdn: ""
} as const;
