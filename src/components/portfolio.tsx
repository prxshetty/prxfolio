"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { profile, education, experience } from "@/data";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
// Staggered per-element blur reveal (see .reveal in globals.css).
const revealDelay = (i: number): CSSProperties =>
  ({ "--reveal-delay": `${i * 70}ms` }) as CSSProperties;

type Job = { company: string; role: string; date: string; year: string; current?: boolean; bullets: string[] };

const jobs: Job[] = [
  {
    company: "House of 434",
    role: "Software Engineer",
    date: "Sep 2026 – Present",
    year: "2026",
    current: true,
    bullets: [
      "Building an intelligent technology platform with the team, focusing on data pipelines, automation workflows, and AI evaluations.",
    ],
  },
  ...experience.map((job) => ({
    company: job.company,
    role: job.shortRole,
    date: job.period,
    year: job.period.match(/20\d{2}/)?.[0] ?? "",
    bullets: job.bullets,
  })),
];

const yearGroups = jobs.reduce<{ year: string; jobs: Job[] }[]>((acc, job) => {
  const group = acc.find((g) => g.year === job.year);
  if (group) group.jobs.push(job);
  else acc.push({ year: job.year, jobs: [job] });
  return acc;
}, []);

type Build = { name: string; tagline: string; href: string; year: string; preview?: string };

/* Curated from GitHub (prxshetty) + known project sites, grouped by
   creation year like Work. Hugo Noir leads 2025; Lumi is 2025. */
const BUILDS: Build[] = [
  { name: "Margin", tagline: "AI writing studio", href: "https://prxshetty.github.io/margin/", year: "2026", preview: "/previews/margin.jpg" },
  { name: "Nottenz", tagline: "Compare Valorant players", href: "https://nottenz.vercel.app", year: "2026", preview: "/previews/nottenz.jpg" },
  { name: "Plume", tagline: "Typing for Android", href: "https://github.com/prxshetty/plume", year: "2026", preview: "/previews/plume.jpg" },
  { name: "Critique", tagline: "Lightweight macOS assistant", href: "https://prxshetty.github.io/Critique/", year: "2026", preview: "/previews/critique.jpg" },
  { name: "Hugo Noir", tagline: "Built with Go", href: "https://themes.gohugo.io/themes/hugo-noir/", year: "2025", preview: "/previews/noir.jpg" },
  { name: "Grok Interviews", tagline: "3.6M interview questions", href: "https://github.com/prxshetty/grokinterviews", year: "2025", preview: "/previews/grok.jpg" },
  { name: "Lumi", tagline: "Foundational Mac-control agent", href: "https://devpost.com/software/lumi-personal-ai-assistant", year: "2025", preview: "/previews/lumi.jpg" },
  { name: "SousChefAI", tagline: "Realtime cooking assistant", href: "https://github.com/prxshetty/SousChefAI", year: "2025", preview: "/previews/souschef.jpg" },
  { name: "JobTrail", tagline: "Job application tracker", href: "https://github.com/prxshetty/JobTrail", year: "2024", preview: "/previews/jobtrail.jpg" },
];

const buildGroups = BUILDS.reduce<{ year: string; items: Build[] }[]>((acc, item) => {
  const group = acc.find((g) => g.year === item.year);
  if (group) group.items.push(item);
  else acc.push({ year: item.year, items: [item] });
  return acc;
}, []);

/* Theme state synced from the <html> class (set pre-hydration by the inline
   init script in layout.tsx, flipped by toggleTheme below). */
function subscribeDark(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}
function getDarkSnapshot() {
  return document.documentElement.classList.contains("dark");
}
function getServerDarkSnapshot() {
  return false;
}

const SECTIONS = [
  { id: "experience", label: "Work" },
  { id: "projects", label: "Builds" },
] as const;

type SectionId = "about" | (typeof SECTIONS)[number]["id"];

/* ---------- icons (SVG only) ---------- */

function FolderClosedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function FolderOpenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}



/* Subtle synthesized UI sounds (no audio assets): a soft pop on section
   switch, a quiet tick on hover — mirroring the reference's toggle/entry
   sounds. Created lazily on first user gesture; distinct from each other. */
let audioCtx: AudioContext | null = null;

function ensureAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/* Entry hover dot — recreated from measured reference parameters:
   sine 664→415Hz exp. over 18ms, gain 0.024 (1ms attack, τ=2.4ms decay),
   oscillator stops at 67ms. Enter only, entries only. */
function playHoverDot() {
  if (typeof window !== "undefined" && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(664, t);
  osc.frequency.exponentialRampToValueAtTime(415, t + 0.018);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.024, t + 0.001);
  gain.gain.setTargetAtTime(0, t + 0.001, 0.0024);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.067);
}

/* Click — recreated from measured reference parameters: lowpass-2940Hz
   noise snap (gain 0.16, τ=1.1ms) layered with sine 697→436Hz
   (gain 0.03, τ=2.8ms, ~70ms). */
function playRefClick(vol = 1) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  // Noise snap
  const len = Math.ceil(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2940;
  lp.Q.value = 1;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime(0.16 * vol, t + 0.001);
  ng.gain.setTargetAtTime(0, t + 0.001, 0.0011);
  src.connect(lp).connect(ng).connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.09);
  // Sine blip
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(697, t);
  osc.frequency.exponentialRampToValueAtTime(436, t + 0.018);
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(0.03 * vol, t + 0.001);
  og.gain.setTargetAtTime(0, t + 0.001, 0.0028);
  osc.connect(og).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.07);
}

/* ---------- helpers ---------- */

function renderInlineLinks(text: string, keyPrefix: string) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, j) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return <span key={`${keyPrefix}-${j}`}>{part}</span>;
    return (
      <a
        key={`${keyPrefix}-${j}`}
        href={m[2]}
        target={m[2].startsWith("http") ? "_blank" : undefined}
        rel={m[2].startsWith("http") ? "noreferrer" : undefined}
        className="text-[var(--foreground)] decoration-transparent underline underline-offset-2 transition hover:decoration-[var(--text-faint)]"
      >
        {m[1]}
      </a>
    );
  });
}

function Collapse({ open, id, children }: { open: boolean; id?: string; children: React.ReactNode }) {
  // Once the height animation settles, let overflow become visible so
  // absolutely-positioned descendants (hover previews) are not clipped
  // by this container; re-hide while collapsing.
  const [settled, setSettled] = useState(open);
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          onAnimationStart={() => {
            if (!open) setSettled(false);
          }}
          onAnimationComplete={() => {
            if (open) setSettled(true);
          }}
          style={settled && open ? { overflow: "visible" } : undefined}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Bullets({ items, prefix }: { items: string[]; prefix: string }) {
  return (
    <ul className="space-y-1.5 pb-3 pt-1 text-[13px] leading-5 text-[var(--text-secondary)]">
      {items.map((b, i) => (
        <li key={i} className="relative pl-4 before:absolute before:left-0 before:top-[9px] before:size-1 before:rounded-full before:bg-[var(--text-faint)]">
          {renderInlineLinks(b, `${prefix}-${i}`)}
        </li>
      ))}
    </ul>
  );
}

const SOCIALS = [
  { label: "X", href: profile.links.x, external: true },
  { label: "LinkedIn", href: profile.links.linkedin, external: true },
  { label: "Email", href: profile.links.email, external: false },
  { label: "Resume", href: profile.links.resume, external: true },
];

function SocialRow({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Social links" className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}>
      {SOCIALS.map((s) => (
        <a
          key={s.label}
          href={s.href}
          target={s.external ? "_blank" : undefined}
          rel={s.external ? "noreferrer" : undefined}
          className="text-[13px] leading-5 text-[var(--text-faint)] outline-none transition hover:text-[var(--foreground)] focus-visible:text-[var(--foreground)]"
        >
          {s.label}
        </a>
      ))}
    </nav>
  );
}

function ProfileNav({ active, onSelect }: { active: SectionId; onSelect: (id: SectionId) => void }) {
  return (
    <nav aria-label="Sections" className="flex flex-row flex-wrap items-center justify-end gap-x-4 sm:gap-x-5">
      {SECTIONS.map((s) => {
        const selected = active === s.id;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(s.id)}
            className={`flex h-[23px] items-center text-[13px] leading-[23px] outline-none transition focus-visible:text-[var(--foreground)] ${
              selected ? "font-medium text-[var(--foreground)]" : "text-[var(--text-faint)] hover:text-[var(--foreground)]"
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </nav>
  );
}

/* Inline self-hosted video trigger: hover ~0.9s on fine pointers opens a
   clean muted looping preview (no player chrome); click/tap opens a
   minimal modal player with sound -- click the video to pause/resume,
   with just a slim seek bar (no play/pause, volume or fullscreen
   buttons). */
function VideoTrigger({ label, src, poster, ariaLabel }: { label: string; src: string; poster: string; ariaLabel: string }) {
  const [preview, setPreview] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [fromPreview, setFromPreview] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [showControls, setShowControls] = useState(true);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, []);

  const pokeControls = () => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setShowControls(false);
    }, 2000);
  };

  const closeVideo = useCallback(() => {
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    setModalOpen(false);
  }, []);

  const openVideo = () => {
    pokeControls();
    setFromPreview(preview);
    pendingSeekRef.current = preview ? (previewVideoRef.current?.currentTime ?? null) : null;
    setPlaying(true);
    setProgress(0);
    setDuration(0);
    setPreview(false);
    setModalOpen(true);
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const fmtTime = (s: number) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeModalRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    closeModalRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeVideo();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      lastFocusedRef.current?.focus?.();
    };
  }, [modalOpen, closeVideo]);

  // Ensure the modal video actually starts playing even when it opens
  // from a hover preview: the exiting preview holds the same media, so
  // the new element's autoplay attribute can stall at readyState 0.
  // A short mount-time retry calling play() kicks the load loose; it
  // stops as soon as the video has data and never overrides a pause
  // once playback is underway.
  useEffect(() => {
    if (!modalOpen) return;
    const v = videoRef.current;
    if (!v) return;
    const start = () => {
      const p = v.play();
      if (p) void p.catch(() => undefined);
    };
    start();
    const t1 = setTimeout(start, 250);
    v.addEventListener("loadedmetadata", start, { once: true });
    return () => {
      clearTimeout(t1);
      v.removeEventListener("loadedmetadata", start);
    };
  }, [modalOpen]);

  const cancelTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <>
    <span
      className="relative inline-block"
      onMouseEnter={() => {
        if (typeof window !== "undefined" && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        cancelTimer();
        timerRef.current = setTimeout(() => setPreview(true), 120);
      }}
      onMouseLeave={() => {
        cancelTimer();
        setPreview(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={modalOpen}
        aria-label={ariaLabel}
        onClick={() => {
          playRefClick(0.75);
          openVideo();
        }}
        className="text-[var(--foreground)] decoration-[var(--text-faint)] underline decoration-dotted underline-offset-2 outline-none transition hover:decoration-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
      >
        {label}
      </button>

      <AnimatePresence>
        {preview && !modalOpen && (
          <motion.span
            layoutId={`video-frame-${label}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            style={{ transformOrigin: "top left" }}
            onClick={() => {
              playRefClick(0.75);
              openVideo();
            }}
            className="absolute left-0 top-full z-50 mt-3 block w-[min(82vw,380px)] cursor-pointer origin-top-left overflow-hidden rounded-lg border border-[var(--line)] bg-black shadow-2xl"
          >
            <video
              ref={previewVideoRef}
              src={src}
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              aria-label={`${label} preview`}
              className="pointer-events-none block aspect-video h-full w-full object-cover"
              onLoadedMetadata={(e) => {
                if (pendingSeekRef.current != null) {
                  e.currentTarget.currentTime = pendingSeekRef.current;
                  pendingSeekRef.current = null;
                }
              }}
            />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
    {typeof document !== "undefined" && createPortal(
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4 backdrop-blur-xl sm:p-8"
            onClick={closeVideo}
          >
            <button
              ref={closeModalRef}
              type="button"
              aria-label="Close video"
              onClick={closeVideo}
              className="absolute right-5 top-5 flex size-9 items-center justify-center rounded-full bg-white/10 text-white outline-none transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white active:scale-95"
            >
              <CloseIcon />
            </button>
            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={`${label} video`}
              layoutId={`video-frame-${label}`}
              initial={fromPreview ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{
                opacity: { duration: 0.38, ease: EASE_OUT },
                scale: { type: "spring", stiffness: 260, damping: 30, mass: 0.9 },
                layout: { type: "spring", stiffness: 220, damping: 32, mass: 0.9 },
              }}
              className="w-[min(92vw,860px)] overflow-hidden rounded-lg bg-black shadow-2xl ring-1 ring-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                onMouseMove={pokeControls}
                className={`group relative bg-black ${!showControls && playing ? "cursor-none" : ""}`}
              >
                <video
                  ref={videoRef}
                  // Distinct URL from the hover preview: sharing the same
                  // media URL between the exiting preview element and this
                  // one can stall loading at readyState 0 in Chromium.
                  src={`${src}?full`}
                  poster={poster}
                  autoPlay
                  playsInline
                  aria-label={`${label} video`}
                  className="block aspect-video w-full cursor-pointer"
                  onClick={() => {
                    pokeControls();
                    togglePlay();
                  }}
                  onPlay={() => setPlaying(true)}
                  onPause={() => {
                    setPlaying(false);
                    setShowControls(true);
                    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
                  }}
                  onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration);
                    if (pendingSeekRef.current != null) {
                      e.currentTarget.currentTime = pendingSeekRef.current;
                      pendingSeekRef.current = null;
                    }
                  }}
                />
                <div
                  className={`absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pb-3 pt-10 text-white transition-opacity duration-300 ${
                    !showControls && playing ? "pointer-events-none opacity-0" : "opacity-100"
                  }`}
                >
                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.1}
                    value={progress}
                    aria-label="Seek"
                    onChange={(e) => {
                      const v = videoRef.current;
                      if (!v) return;
                      v.currentTime = Number(e.target.value);
                      setProgress(Number(e.target.value));
                    }}
                    className="h-1 min-w-0 flex-1 cursor-pointer accent-white"
                  />
                  <span className="shrink-0 text-[12px] tabular-nums text-white/90">
                    {fmtTime(progress)} / {fmtTime(duration)}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    )}
    </>
  );
}

export default function Portfolio() {
  const [active, setActive] = useState<SectionId>("about");
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openYears, setOpenYears] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(yearGroups.map((g) => [g.year, true])),
  );
  const [hoverProject, setHoverProject] = useState<string | null>(null);
  const [buildsOpenYears, setBuildsOpenYears] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(buildGroups.map((g, i) => [g.year, i === 0])),
  );
  const projectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDark = useSyncExternalStore(subscribeDark, getDarkSnapshot, getServerDarkSnapshot);
  const themeTargetRef = useRef<boolean | null>(null);

  // Theme toggle: a single View Transition circle reveal expanding from
  // the globe's on-screen position, with a soft blurred edge (same
  // mechanism as react-theme-switch-animation's BLUR_CIRCLE reveal).
  // The canvas art redraws synchronously inside the callback (via
  // stipple-theme) so the "new" snapshot carries the complete new theme.
  // Falls back to an instant switch when the API or motion is
  // unavailable.
  const toggleTheme = () => {
    const current = themeTargetRef.current ?? document.documentElement.classList.contains("dark");
    const next = !current;
    themeTargetRef.current = next;
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* storage unavailable — theme still applies for this visit */
    }

    const root = document.documentElement;
    const apply = () => {
      root.classList.toggle("dark", next);
      // Redraw the canvases synchronously before the new snapshot is taken.
      window.dispatchEvent(new CustomEvent("stipple-theme", { detail: { dark: next } }));
    };

    type VTDocument = Document & {
      startViewTransition?: (cb: () => void) => { finished?: Promise<void> };
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vtDoc = document as VTDocument;
    if (!vtDoc.startViewTransition || reduced) {
      apply();
      playRefClick(0.75);
      return;
    }

    // Globe centre in viewport coordinates (art canvas maps source
    // 455,385 inside the 1134x690 frame); fall back to the corner.
    let x = window.innerWidth - 60;
    let y = window.innerHeight - 80;
    const artEl = document.querySelector<HTMLCanvasElement>("canvas[data-stipple-art]");
    if (artEl) {
      const r = artEl.getBoundingClientRect();
      if (r.width > 0) {
        x = r.left + (455 / 1134) * r.width;
        y = r.top + (385 / 690) * r.height;
      }
    }
    const maxRadius = Math.max(
      Math.hypot(x, y),
      Math.hypot(window.innerWidth - x, y),
      Math.hypot(x, window.innerHeight - y),
      Math.hypot(window.innerWidth - x, window.innerHeight - y),
    );
    // Extra radius covers the feathered edge so corners are fully
    // revealed at the end.
    const size = Math.ceil(maxRadius * 3.3);
    const duration = 950;
    // Soft-blurred circle mask (BLUR_CIRCLE-style): the circle sits
    // inside the viewBox (r=40 of 50) so the Gaussian feather is never
    // clipped by the mask image's own box, giving a clean glowing edge
    // between the old and new themes.
    const circleMask = `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><defs><filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><circle cx="0" cy="0" r="40" fill="white" filter="url(%23b)"/></svg>')`;

    const style = document.createElement("style");
    style.id = "theme-vt-style";
    style.textContent = `
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none;
        mix-blend-mode: normal;
      }
      ::view-transition-new(root) {
        mask: ${circleMask} 0 0 / 0 no-repeat;
        animation: themeCircleReveal ${duration}ms cubic-bezier(0.23, 1, 0.32, 1) both;
        will-change: mask-size, mask-position;
      }
      @keyframes themeCircleReveal {
        from {
          mask-size: 0px;
          mask-position: ${x}px ${y}px;
        }
        to {
          mask-size: ${size}px;
          mask-position: ${x - size / 2}px ${y - size / 2}px;
        }
      }
    `;
    document.head.appendChild(style);
    root.classList.add("theme-vt");
    const cleanup = () => {
      root.classList.remove("theme-vt");
      style.remove();
    };
    try {
      const vt = vtDoc.startViewTransition(apply);
      if (vt?.finished) vt.finished.then(cleanup, cleanup);
      else window.setTimeout(cleanup, duration + 80);
    } catch {
      cleanup();
      apply();
    }
    playRefClick(0.75);
  };

  // Safety net for the art-gated reveal (see globals.css): StippleArt
  // normally adds .art-ready at its first visible frame; this ensures
  // the text reveal still plays if the artwork ever fails to mount.
  useEffect(() => {
    const id = window.setTimeout(() => {
      document.documentElement.classList.add("art-ready");
    }, 1800);
    return () => window.clearTimeout(id);
  }, []);

  // Unlock Web Audio on the first pointer press so hover ticks can play.
  useEffect(() => {
    const unlock = () => ensureAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const handleSelect = (id: SectionId) => {
    if (id === active) return;
    playRefClick();
    setActive(id);
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative z-10 flex min-h-svh flex-col">
        {/* Centered 570px column; nav sits top-right on the name row.
            my-auto centers when content is shorter than the viewport and
            collapses to the padding floor when it scrolls. */}
        <div className="mx-auto my-auto w-full max-w-[570px] px-6 pb-10 pt-10 lg:px-0 lg:py-16">
          <div className="w-full">
            <div className="reveal flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2" style={revealDelay(0)}>
              <h1 className="text-[15px] font-normal leading-[23px] text-[var(--foreground)]">
                <button
                  type="button"
                  onClick={() => handleSelect("about")}
                  aria-label="Pranam Shetty — home"
                  className="rounded text-left outline-none transition hover:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                >
                  Pranam Shetty
                </button>
              </h1>
              <ProfileNav active={active} onSelect={handleSelect} />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, filter: "blur(6px)", y: -8, transition: { duration: 0.15, ease: EASE_OUT } }}
                transition={{ duration: 0.15, ease: EASE_OUT }}
                className="mt-6 min-h-[462px] lg:min-h-[420px]"
              >
                {active === "about" && (
                  <section aria-label="About">
                    <div className="space-y-[23px] text-[14px] leading-[23px] text-[var(--text-secondary)]">
                      <p className="reveal" style={revealDelay(0)}>
                        Hey there — thanks for stopping by. I&apos;m Pranam, an AI software engineer based in New York, currently working on{" "}
                        <VideoTrigger label="Relay" src="/videos/relay.mp4" poster="/videos/relay.jpg" ariaLabel="Relay — watch the product demo" />{" "}
                        at House of 434.
                      </p>
                      <p className="reveal" style={revealDelay(1)}>
                        Before that at GoodFin, I evaluated 23 LLMs on proprietary financial data — featured live on{" "}
                        <VideoTrigger label="CNBC" src="/videos/cnbc.mp4" poster="/videos/cnbc.jpg" ariaLabel="CNBC — watch the video" />.
                      </p>
                      <p className="reveal" style={revealDelay(2)}>
                        In my free time, I read and work on projects — right now that&apos;s HireMeOrElse, a recursive, multi-threaded
                        job application agent that I believe is the fastest one out there.
                      </p>
                      <p className="reveal" style={revealDelay(3)}>
                        Feel free to say hello if you&apos;d like to chat or work together — or read this again in{" "}
                        <button
                          type="button"
                          onClick={toggleTheme}
                          aria-pressed={isDark}
                          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
                          className="text-[var(--foreground)] decoration-[var(--text-faint)] underline decoration-dotted underline-offset-2 outline-none transition hover:decoration-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                        >
                          {isDark ? "light" : "dark"}
                        </button>
                        .
                      </p>
                    </div>
                  </section>
                )}

                {active === "experience" && (
                  <section aria-labelledby="experience-heading">
                    <h2 id="experience-heading" className="sr-only">
                      Work
                    </h2>
                    <div className="relative mt-1">
                      {yearGroups.map((group, groupIdx) => {
                        const groupOpen = openYears[group.year] ?? true;
                        return (
                          <div key={group.year} className="reveal relative" style={revealDelay(groupIdx)}>
                            {groupOpen && <span className="absolute bottom-[31px] left-[7px] top-[24px] w-px bg-[var(--line)]" aria-hidden />}
                            <button
                              type="button"
                              aria-expanded={groupOpen}
                              aria-controls={`year-${group.year}`}
                              onClick={() => {
                                playRefClick(0.75);
                                setOpenYears((s) => ({ ...s, [group.year]: !groupOpen }));
                              }}
                              className="relative z-10 flex h-8 w-full items-center gap-2 rounded-md px-2 text-left outline-none transition hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                            >
                              <span className="flex w-4 shrink-0 items-center justify-center text-[var(--text-secondary)]" aria-hidden>
                                {groupOpen ? <FolderOpenIcon /> : <FolderClosedIcon />}
                              </span>
                              <span className="text-[14px] leading-[23px] text-[var(--foreground)]">{group.year}</span>
                            </button>
                            <Collapse open={groupOpen} id={`year-${group.year}`}>
                              <ul className="relative ml-[7px] space-y-0.5 pb-2 pl-5">
                                {group.jobs.map((job, jobIndex) => {
                                  const open = openJob === job.company;
                                  return (
                                    <li key={job.company} className="relative">
                                      {jobIndex === group.jobs.length - 1 ? (
                                        <>
                                          <span aria-hidden className="absolute -left-5 top-[13px] h-[6px] w-[6px] rounded-bl-[6px] border-b border-l border-[var(--line)]" />
                                          <span className="absolute -left-[14px] top-[18px] h-px w-[6px] bg-[var(--line)]" aria-hidden />
                                        </>
                                      ) : (
                                        <span className="absolute -left-5 top-[18px] h-px w-3 bg-[var(--line)]" aria-hidden />
                                      )}
                                      <button
                                        type="button"
                                        aria-expanded={open}
                                        aria-controls={`job-${job.company}`}
                                        onClick={() => {
                                          playRefClick(0.75);
                                          setOpenJob(open ? null : job.company);
                                        }}
                                        onMouseEnter={playHoverDot}
                                        className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left outline-none transition hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                                      >
                                        <span className="shrink-0 text-[14px] text-[var(--foreground)]">{job.company}</span>
                                        <span className="hidden min-w-0 truncate text-[14px] text-[var(--text-faint)] sm:inline">{job.role}</span>
                                        {job.current && (
                                          <span className="shrink-0 rounded-full bg-[var(--pill)] px-1.5 py-px text-[11px] leading-4 text-[var(--pill-foreground)]">
                                            Current
                                          </span>
                                        )}
                                        <span className="ml-auto shrink-0 text-[14px] text-[var(--text-faint)]">
                                          {job.date.replace(/\s*20\d{2}/g, "").replace(/\s*–\s*Present/g, "").replace(/\s{2,}/g, " ").trim()}
                                        </span>
                                      </button>
                                      <Collapse open={open} id={`job-${job.company}`}>
                                        <div className="pl-2 pr-2">
                                          <Bullets items={job.bullets} prefix={job.company} />
                                        </div>
                                      </Collapse>
                                    </li>
                                  );
                                })}
                              </ul>
                            </Collapse>
                          </div>
                        );
                      })}
                    </div>

                    {education.length > 0 && (
                      <div className="reveal mt-8" style={revealDelay(yearGroups.length)}>
                        <h3 className="text-[14px] font-normal leading-[23px] text-[var(--text-secondary)]">Education</h3>
                        <ul className="mt-1 space-y-2">
                          {education.map((ed) => (
                            <li key={`${ed.school}-${ed.degree}`} className="flex items-baseline justify-between gap-3">
                              <span className="text-[14px] text-[var(--foreground)]">
                                {ed.degree} <span className="text-[var(--text-faint)]">{ed.field} · {ed.school}</span>
                              </span>
                              <span className="shrink-0 text-[14px] text-[var(--text-faint)]">{ed.date}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                )}

                {active === "projects" && (
                  <section aria-labelledby="projects-heading">
                    <h2 id="projects-heading" className="sr-only">
                      Builds
                    </h2>
                    <div className="relative mt-1">
                      {buildGroups.map((group, groupIdx) => {
                        const groupOpen = buildsOpenYears[group.year] ?? false;
                        return (
                          <div key={group.year} className="reveal relative" style={revealDelay(groupIdx)}>
                            {groupOpen && <span className="absolute bottom-[31px] left-[7px] top-[24px] w-px bg-[var(--line)]" aria-hidden />}
                            <button
                              type="button"
                              aria-expanded={groupOpen}
                              aria-controls={`build-year-${group.year}`}
                              onClick={() => {
                                playRefClick(0.75);
                                // Single-open accordion: opening a year closes the others
                                setBuildsOpenYears(() => {
                                  const next: Record<string, boolean> = Object.fromEntries(
                                    buildGroups.map((g) => [g.year, false]),
                                  );
                                  if (!groupOpen) next[group.year] = true;
                                  return next;
                                });
                              }}
                              onMouseEnter={() => playHoverDot()}
                              className="relative z-10 flex h-8 w-full items-center gap-2 rounded-md px-2 text-left outline-none transition hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                            >
                              <span className="flex w-4 shrink-0 items-center justify-center text-[var(--text-secondary)]" aria-hidden>
                                {groupOpen ? <FolderOpenIcon /> : <FolderClosedIcon />}
                              </span>
                              <span className="text-[14px] leading-[23px] text-[var(--foreground)]">{group.year}</span>
                            </button>
                            <Collapse open={groupOpen} id={`build-year-${group.year}`}>
                              <ul className="relative ml-[7px] space-y-0.5 pb-2 pl-5">
                                {group.items.map((item, itemIndex) => (
                                  <li
                                    key={item.name}
                                    className="relative"
                                    onMouseEnter={() => {
                                      if (typeof window !== "undefined" && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
                                      if (projectTimerRef.current) clearTimeout(projectTimerRef.current);
                                      projectTimerRef.current = setTimeout(() => setHoverProject(item.name), 120);
                                    }}
                                    onMouseLeave={() => {
                                      if (projectTimerRef.current) clearTimeout(projectTimerRef.current);
                                      setHoverProject(null);
                                    }}
                                  >
                                    {itemIndex === group.items.length - 1 ? (
                                      <>
                                        <span aria-hidden className="absolute -left-5 top-[13px] h-[6px] w-[6px] rounded-bl-[6px] border-b border-l border-[var(--line)]" />
                                        <span className="absolute -left-[14px] top-[18px] h-px w-[6px] bg-[var(--line)]" aria-hidden />
                                      </>
                                    ) : (
                                      <span className="absolute -left-5 top-[18px] h-px w-3 bg-[var(--line)]" aria-hidden />
                                    )}
                                    <a
                                      href={item.href}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={() => playRefClick()}
                                      onMouseEnter={playHoverDot}
                                      className="group flex h-9 w-full items-center gap-3 rounded-md px-2 outline-none transition hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                                    >
                                      <span className="shrink-0 text-[14px] leading-[23px] text-[var(--foreground)]">{item.name}</span>
                                      <span className="ml-auto min-w-0 truncate text-right text-[13px] leading-5 text-[var(--text-faint)]">
                                        {item.tagline}
                                      </span>
                                    </a>
                                    <AnimatePresence>
                                      {hoverProject === item.name && item.preview && (
                                        <motion.div
                                          initial={{ opacity: 0, scale: 0.96, y: 4 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.98, y: 2, transition: { duration: 0.15, ease: EASE_OUT } }}
                                          transition={{ duration: 0.22, ease: EASE_OUT }}
                                          style={{ transformOrigin: "top right" }}
                                          className="pointer-events-none absolute right-0 top-full z-50 mt-1 w-[min(82vw,380px)] origin-top-right overflow-hidden rounded-lg border border-[var(--line)] bg-black shadow-2xl"
                                        >
                                          <Image
                                            src={item.preview}
                                            alt={`${item.name} preview`}
                                            width={680}
                                            height={425}
                                            className="aspect-video w-full object-cover object-top"
                                          />
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </li>
                                ))}
                              </ul>
                            </Collapse>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Time (left) + socials (right), mirroring the name/nav header row */}
            <div className="reveal mt-10 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1" style={revealDelay(4)}>
              <p className="text-[13px] leading-5 text-[var(--text-faint)]">{profile.location}</p>
              <SocialRow />
            </div>
          </div>
        </div>

      </main>
    </MotionConfig>
  );
}
