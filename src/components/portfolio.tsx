"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { profile, education, experience, projects } from "@/data";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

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

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "experience", label: "Work" },
  { id: "projects", label: "Building" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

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

function ArrowUpRight({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M7 17L17 7M9 7h8v8" />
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

function ProjectGlyph({ type }: { type: string }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true } as const;
  if (type === "paykit") return (<svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" strokeLinecap="round" /></svg>);
  if (type === "superzed") return (<svg {...common}><path d="M6 5h12l-9 9h9" strokeLinecap="round" strokeLinejoin="round" /><path d="M5 19h14" strokeLinecap="round" opacity="0.5" /></svg>);
  if (type === "hitch") return (<svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9l3 3-3 3M12 15h5" strokeLinecap="round" strokeLinejoin="round" /></svg>);
  return (<svg {...common}><path d="M12 3l7 4v5c0 4-2.8 7-7 8-4.2-1-7-4-7-8V7l7-4z" strokeLinejoin="round" /><path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>);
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
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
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

export default function Portfolio() {
  const [active, setActive] = useState<SectionId>("about");
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openYears, setOpenYears] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(yearGroups.map((g) => [g.year, true])),
  );
  const [photoOpen, setPhotoOpen] = useState(false);
  const [timeLabel, setTimeLabel] = useState<string | null>(null);
  const closePhotoRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  // Unlock Web Audio on the first pointer press so hover ticks can play.
  useEffect(() => {
    const unlock = () => ensureAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    const update = () => {
      const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
      const time = fmt.format(new Date()).replace(/\s/g, "").toLowerCase();
      setTimeLabel(`${time} in ${profile.location}`);
    };
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!photoOpen) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    closePhotoRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhotoOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      lastFocusedRef.current?.focus?.();
    };
  }, [photoOpen]);

  const handleSelect = (id: SectionId) => {
    if (id === active) return;
    playRefClick();
    setActive(id);
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative min-h-svh">
        {/* Centered 570px column; nav sits top-right on the name row */}
        <div className="reveal mx-auto w-full max-w-[570px] px-6 pb-10 pt-10 lg:px-0 lg:pb-[120px] lg:pt-[120px]">
          <div className="w-full">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-x-4">
              <h1 className="text-[15px] font-normal leading-[23px] text-[var(--foreground)]">
                <button
                  type="button"
                  onClick={() => setPhotoOpen(true)}
                  aria-label="Pranam Shetty — view photo"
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
                initial={{ opacity: 0, filter: "blur(8px)", y: 10 }}
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                exit={{ opacity: 0, filter: "blur(6px)", y: -8, transition: { duration: 0.15, ease: EASE_OUT } }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                className="mt-6 min-h-[420px]"
              >
                {active === "about" && (
                  <section aria-label="About">
                    <div className="space-y-[23px] text-[14px] leading-[23px] text-[var(--text-secondary)]">
                      <p>Hey there — thanks for stopping by. I&apos;m Pranam, an AI software engineer based in New York.</p>
                      <p>
                        I&apos;ve spent the last few years building AI and ML systems across fintech, open source, and independent projects — from an
                        end-to-end LLM benchmarking pipeline for financial reasoning at GoodFin,{" "}
                        {renderInlineLinks("featured live on [CNBC](https://drive.google.com/file/d/1mgHM0do_BvjVAWK2H_XLJJLTOmNzYFbU/view)", "cnbc")},
                        to local-first tools that run entirely on your own machine.
                      </p>
                      <p>
                        These days I&apos;m building HireMeOrElse, a computer-use agent that automates the job search and application process — and
                        tinkering with projects like {renderInlineLinks("[Margin](https://prxshetty.github.io/margin/)", "margin")},{" "}
                        {renderInlineLinks("[Hugo Noir](https://themes.gohugo.io/themes/hugo-noir/)", "noir")}, and Critique along the way.
                      </p>
                      <p>
                        Feel free to say hello if you&apos;d like to chat or work together — you can reach me on{" "}
                        {renderInlineLinks(`[X](${profile.links.x})`, "x")} or{" "}
                        {renderInlineLinks(`[LinkedIn](${profile.links.linkedin})`, "li")}, or see my code on{" "}
                        {renderInlineLinks(`[GitHub](${profile.links.github})`, "gh")}.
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
                      <span className="absolute bottom-3 left-[7px] top-3 w-px bg-[var(--line)]" aria-hidden />
                      {yearGroups.map((group) => {
                        const groupOpen = openYears[group.year] ?? true;
                        return (
                          <div key={group.year}>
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
                              <span className="flex w-4 shrink-0 items-center justify-center bg-[var(--background)] text-[var(--text-secondary)]" aria-hidden>
                                {groupOpen ? <FolderOpenIcon /> : <FolderClosedIcon />}
                              </span>
                              <span className="text-[14px] leading-[23px] text-[var(--foreground)]">{group.year}</span>
                            </button>
                            <Collapse open={groupOpen} id={`year-${group.year}`}>
                              <ul className="relative ml-[7px] space-y-0.5 border-l border-[var(--line)] pb-2 pl-5">
                                {group.jobs.map((job) => {
                                  const open = openJob === job.company;
                                  return (
                                    <li key={job.company} className="relative">
                                      <span className="absolute -left-5 top-1/2 h-px w-3 bg-[var(--line)]" aria-hidden />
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
                      <div className="mt-8">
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
                      Building
                    </h2>
                    <ul className="mt-1 space-y-1">
                      {projects.map((p) => (
                        <li key={p.name}>
                          <a
                            href={p.href}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => playRefClick()}
                            onMouseEnter={playHoverDot}
                            className="group flex w-full items-center gap-3 rounded-md px-2 py-2 outline-none transition hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-[var(--text-faint)]"
                          >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--card)] text-[var(--text-secondary)] transition group-hover:text-[var(--foreground)] [&_svg]:size-5" aria-hidden>
                              <ProjectGlyph type={p.icon} />
                            </span>
                            <span className="min-w-0">
                              <span className="text-[14px] leading-[23px] text-[var(--foreground)]">{p.name}</span>
                              <span className="mt-0.5 block text-[13px] leading-5 text-[var(--text-faint)]">{p.description}</span>
                            </span>
                            <span className="ml-auto shrink-0 text-[var(--text-faint)] transition group-hover:text-[var(--foreground)]" aria-hidden>
                              <ArrowUpRight />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Time (left) + socials (right), mirroring the name/nav header row */}
            <div className="mt-10 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="text-[13px] leading-5 text-[var(--text-faint)]">{timeLabel ?? profile.location}</p>
              <SocialRow />
            </div>
          </div>
        </div>

        {/* ---- Photo overlay ---- */}
        <AnimatePresence>
          {photoOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
              onClick={() => setPhotoOpen(false)}
            >
              <button
                ref={closePhotoRef}
                type="button"
                aria-label="Close photo"
                onClick={() => setPhotoOpen(false)}
                className="absolute right-5 top-5 flex size-9 items-center justify-center rounded-full bg-white/10 text-white outline-none transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white active:scale-95"
              >
                <CloseIcon />
              </button>
              <div role="dialog" aria-modal="true" aria-label="Photo of Pranam Shetty" onClick={(e) => e.stopPropagation()}>
                <Image src="/footer-dark.png" alt="Pranam Shetty" width={1200} height={278} className="hidden h-auto w-[min(90vw,640px)] dark:block" priority />
                <Image src="/footer-light.png" alt="Pranam Shetty" width={1200} height={278} className="h-auto w-[min(90vw,640px)] dark:hidden" priority />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
