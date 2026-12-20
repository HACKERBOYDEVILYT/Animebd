"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type Hls from "hls.js";
import {
  AlertTriangle,
  ArrowRight,
  Captions,
  Check,
  Gauge,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Server,
  Volume2,
  VolumeX
} from "lucide-react";

export type PlayerStream = {
  url: string;
  directUrl: string;
  quality: string | null;
  codec: string | null;
  format: string;
};

export type PlayerSubtitle = { label: string; language: string; url: string };

type Props = {
  titleSlug: string;
  titleName: string;
  poster?: string | null;
  season: number;
  episode: number;
  episodeName?: string | null;
  episodeId: string;
  streams: PlayerStream[];
  subtitles: PlayerSubtitle[];
  next: { season: number; episode: number } | null;
  signedIn: boolean;
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function Player({
  titleSlug,
  titleName,
  poster,
  season,
  episode,
  episodeName,
  episodeId,
  streams,
  subtitles,
  next,
  signedIn
}: Props) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef(0);

  const [sourceIndex, setSourceIndex] = useState(0);
  const [levels, setLevels] = useState<{ index: number; height: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState<"none" | "source" | "quality" | "subs" | "speed">("none");
  const [activeSub, setActiveSub] = useState(-1);
  const [resumeAt, setResumeAt] = useState(0);

  const activeSource = streams[sourceIndex];

  const clearWatchdog = () => {
    if (watchdogRef.current) {
      clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  };

  // Resume position (server first, then localStorage for guests).
  useEffect(() => {
    let cancelled = false;

    async function load() {
      let position = 0;
      if (signedIn) {
        try {
          const res = await fetch(`/api/progress?episodeId=${episodeId}`, { cache: "no-store" });
          if (res.ok) {
            const payload = (await res.json()) as { data?: { positionSec?: number } | null };
            position = payload.data?.positionSec ?? 0;
          }
        } catch {
          /* ignore */
        }
      }
      if (!position) {
        const raw = window.localStorage.getItem(`ab:pos:${episodeId}`);
        position = raw ? Number(raw) : 0;
      }
      if (!cancelled && Number.isFinite(position) && position > 5) {
        setResumeAt(position);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [episodeId, signedIn]);

  // Attach the stream.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSource) return;

    let disposed = false;
    setError(null);
    setLoading(true);
    setLevels([]);
    setCurrentLevel(-1);
    setPlaying(false);

    const seekTo = resumeAt;
    setResumeAt(0);

    const onReady = () => {
      if (disposed) return;
      clearWatchdog();
      setLoading(false);
      if (seekTo > 0) {
        video.currentTime = seekTo;
        setResumeAt(seekTo);
      }
      void video.play().catch(() => undefined);
    };

    watchdogRef.current = setTimeout(() => {
      if (disposed) return;
      if (video.readyState < 2) {
        setLoading(false);
        setError("Playback did not start on this mirror.");
      }
    }, 20_000);

    async function attach() {
      if (!video || !activeSource) return;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (activeSource.format === "hls") {
        const mod = await import("hls.js");
        const Hls = mod.default;

        if (Hls.isSupported()) {
          const hls = new Hls({
            maxBufferLength: 40,
            maxMaxBufferLength: 120,
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 90
          });
          hlsRef.current = hls;

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (disposed) return;
            const mapped = hls.levels.map((level, index) => ({
              index,
              height: level.height || 0
            }));
            setLevels(mapped);
            onReady();
          });

          hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
            setCurrentLevel(hls.autoLevelEnabled ? -1 : data.level);
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (disposed || !data.fatal) return;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
              return;
            }
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
              return;
            }
            setError("This mirror is not responding.");
            setLoading(false);
          });

          hls.loadSource(activeSource.url);
          hls.attachMedia(video);
          return;
        }

        // Native HLS (Safari / iOS)
        video.src = activeSource.url;
        video.addEventListener("loadedmetadata", onReady, { once: true });
        return;
      }

      video.src = activeSource.url;
      video.addEventListener("loadedmetadata", onReady, { once: true });
    }

    void attach();

    return () => {
      disposed = true;
      clearWatchdog();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute("src");
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceIndex, episodeId, activeSource?.url]);

  // Persist progress.
  const saveProgress = useCallback(
    (position: number, duration: number, force = false) => {
      if (!duration || duration < 1) return;
      const now = Date.now();
      if (!force && now - lastSaved.current < 15_000) return;
      lastSaved.current = now;

      if (signedIn) {
        void fetch("/api/progress", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            episodeId,
            positionSec: Math.floor(position),
            durationSec: Math.floor(duration)
          }),
          keepalive: true
        }).catch(() => undefined);
      } else {
        window.localStorage.setItem(`ab:pos:${episodeId}`, String(Math.floor(position)));
      }
    },
    [episodeId, signedIn]
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTime = () => saveProgress(video.currentTime, video.duration);
    const onPause = () => saveProgress(video.currentTime, video.duration, true);

    video.addEventListener("timeupdate", onTime);
    video.addEventListener("pause", onPause);
    return () => {
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("pause", onPause);
    };
  }, [saveProgress]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      switch (event.key.toLowerCase()) {
        case " ":
        case "k":
          event.preventDefault();
          void (video.paused ? video.play() : video.pause());
          break;
        case "arrowright":
          video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
          break;
        case "arrowleft":
          video.currentTime = Math.max(0, video.currentTime - 10);
          break;
        case "f":
          void toggleFullscreen();
          break;
        case "m":
          video.muted = !video.muted;
          setMuted(video.muted);
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleFullscreen() {
    const shell = videoRef.current?.parentElement;
    if (!shell) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    else await shell.requestFullscreen().catch(() => undefined);
  }

  function applyLevel(index: number) {
    if (!hlsRef.current) return;
    hlsRef.current.currentLevel = index;
    setCurrentLevel(index);
    setMenu("none");
  }

  function applySpeed(value: number) {
    const video = videoRef.current;
    if (video) video.playbackRate = value;
    setSpeed(value);
    setMenu("none");
  }

  function retryNextMirror() {
    if (sourceIndex + 1 < streams.length) {
      setSourceIndex((index) => index + 1);
      return;
    }
    setSourceIndex(0);
  }

  if (!activeSource) {
    return (
      <div className="player-shell grid place-items-center">
        <div className="max-w-sm px-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-gold-400" />
          <p className="text-sm font-semibold">No playable source for this episode</p>
          <p className="mt-2 text-xs text-white/50">
            The upstream returned an empty stream list. Try another episode or run the source
            refresh from the admin panel.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="player-shell group">
        <video
          ref={videoRef}
          poster={poster ?? undefined}
          playsInline
          controls={false}
          crossOrigin="anonymous"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            void (video.paused ? video.play() : video.pause());
          }}
        >
          {subtitles.map((subtitle, index) => (
            <track
              key={`${subtitle.language}-${index}`}
              kind="subtitles"
              label={subtitle.label}
              srcLang={subtitle.language.slice(0, 8)}
              src={subtitle.url}
              default={index === activeSub}
            />
          ))}
        </video>

        {loading && !error ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/40">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-gold-400" />
          </div>
        ) : null}

        {error ? (
          <div className="absolute inset-0 grid place-items-center bg-black/85 px-6 text-center">
            <div className="max-w-sm">
              <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-gold-400" />
              <p className="text-sm font-semibold">{error}</p>
              <p className="mt-2 text-xs text-white/50">
                Mirrors are rotated automatically. You can also try the next source.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-primary !py-2 !text-xs" onClick={retryNextMirror}>
                  <RotateCcw className="h-3.5 w-3.5" /> Switch mirror
                </button>
                <a
                  href={activeSource.directUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="btn btn-ghost !py-2 !text-xs"
                >
                  Open in player
                </a>
              </div>
            </div>
          </div>
        ) : null}

        {/* controls */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:p-4">
          <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-white/15">
            <div
              id="ab-progress"
              className="h-full w-0 rounded-full bg-gold-400 transition-[width] duration-150"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={playing ? "Pause" : "Play"}
              className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
              onClick={() => {
                const video = videoRef.current;
                if (!video) return;
                void (video.paused ? video.play() : video.pause());
              }}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            </button>

            <button
              type="button"
              aria-label={muted ? "Unmute" : "Mute"}
              className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
              onClick={() => {
                const video = videoRef.current;
                if (!video) return;
                video.muted = !video.muted;
                setMuted(video.muted);
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <span className="ml-1 text-[11px] font-medium tabular-nums text-white/60">
              S{season} · E{episode}
              {episodeName ? ` · ${episodeName}` : ""}
            </span>

            <div className="ml-auto flex items-center gap-1.5">
              {streams.length > 1 ? (
                <ControlButton
                  label="Source"
                  icon={<Server className="h-4 w-4" />}
                  active={menu === "source"}
                  onClick={() => setMenu(menu === "source" ? "none" : "source")}
                  panel={
                    <MenuPanel title="Source">
                      {streams.map((stream, index) => (
                        <MenuItem
                          key={`${stream.url}-${index}`}
                          selected={index === sourceIndex}
                          onClick={() => {
                            setSourceIndex(index);
                            setMenu("none");
                          }}
                        >
                          {stream.quality ?? `Source ${index + 1}`}
                          {stream.codec ? <span className="ml-1 text-white/35">· {stream.codec}</span> : null}
                        </MenuItem>
                      ))}
                    </MenuPanel>
                  }
                />
              ) : null}

              {levels.length > 1 ? (
                <ControlButton
                  label="Quality"
                  icon={<Gauge className="h-4 w-4" />}
                  active={menu === "quality"}
                  onClick={() => setMenu(menu === "quality" ? "none" : "quality")}
                  panel={
                    <MenuPanel title="Quality">
                      <MenuItem selected={currentLevel === -1} onClick={() => applyLevel(-1)}>
                        Auto
                      </MenuItem>
                      {levels.map((level) => (
                        <MenuItem
                          key={level.index}
                          selected={currentLevel === level.index}
                          onClick={() => applyLevel(level.index)}
                        >
                          {level.height ? `${level.height}p` : `Level ${level.index + 1}`}
                        </MenuItem>
                      ))}
                    </MenuPanel>
                  }
                />
              ) : null}

              {subtitles.length ? (
                <ControlButton
                  label="Subtitles"
                  icon={<Captions className="h-4 w-4" />}
                  active={menu === "subs"}
                  onClick={() => setMenu(menu === "subs" ? "none" : "subs")}
                  panel={
                    <MenuPanel title="Subtitles">
                      <MenuItem selected={activeSub === -1} onClick={() => setActiveSub(-1)}>
                        Off
                      </MenuItem>
                      {subtitles.map((subtitle, index) => (
                        <MenuItem
                          key={`${subtitle.language}-${index}`}
                          selected={activeSub === index}
                          onClick={() => setActiveSub(index)}
                        >
                          {subtitle.label}
                        </MenuItem>
                      ))}
                    </MenuPanel>
                  }
                />
              ) : null}

              <ControlButton
                label="Speed"
                icon={<span className="text-[11px] font-bold">{speed}×</span>}
                active={menu === "speed"}
                onClick={() => setMenu(menu === "speed" ? "none" : "speed")}
                panel={
                  <MenuPanel title="Speed">
                    {SPEEDS.map((value) => (
                      <MenuItem key={value} selected={speed === value} onClick={() => applySpeed(value)}>
                        {value}×
                      </MenuItem>
                    ))}
                  </MenuPanel>
                }
              />

              <button
                type="button"
                aria-label="Fullscreen"
                className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                onClick={() => void toggleFullscreen()}
              >
                <Maximize className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <ProgressBinder videoRef={videoRef} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold sm:text-lg">{titleName}</h1>
          <p className="mt-0.5 text-xs text-white/40">
            Season {season} · Episode {episode}
            {episodeName ? ` — ${episodeName}` : ""}
          </p>
        </div>

        {next ? (
          <button
            type="button"
            className="btn btn-primary !py-2.5"
            onClick={() => router.push(`/watch/${titleSlug}?season=${next.season}&episode=${next.episode}`)}
          >
            Next episode <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ProgressBinder({ videoRef }: { videoRef: React.RefObject<HTMLVideoElement | null> }) {
  useEffect(() => {
    const video = videoRef.current;
    const bar = document.getElementById("ab-progress");
    if (!video || !bar) return;

    const onTime = () => {
      const percent = video.duration ? (video.currentTime / video.duration) * 100 : 0;
      bar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
    };

    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, [videoRef]);

  return null;
}

function ControlButton({
  label,
  icon,
  panel,
  active,
  onClick
}: {
  label: string;
  icon: React.ReactNode;
  panel: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={active}
        onClick={onClick}
        className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 ${
          active ? "bg-gold-400 text-[#17120a]" : "bg-white/10 hover:bg-white/20"
        }`}
      >
        {icon}
      </button>
      {active ? panel : null}
    </div>
  );
}

function MenuPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute bottom-11 right-0 z-20 w-44 overflow-hidden rounded-xl border border-white/10 bg-[#0b0b10]/95 py-1 shadow-2xl backdrop-blur">
      <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/35">{title}</p>
      <div className="max-h-56 overflow-y-auto">{children}</div>
    </div>
  );
}

function MenuItem({
  children,
  selected,
  onClick
}: {
  children: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12px] transition ${
        selected ? "text-gold-400" : "text-white/75 hover:bg-white/10"
      }`}
    >
      <span className="truncate">{children}</span>
      {selected ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
    </button>
  );
}
