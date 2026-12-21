"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DIRECTIONS, DIRECTION_IDS } from "@/engine/directions";
import { Stage } from "./Maker";
import "./maker.css";

// The home page, made the way the sites are made: a film-like opening, one line to type, then the
// twenty art directions and how it works. Typing goes straight to /create.

const EXAMPLES = ["A dentist clinic in Islamabad", "An AI startup that reads contracts", "A boutique hotel by the sea", "A boxing gym in Karachi"];

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setOn(true), io.disconnect()), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`hm-rv ${on ? "in" : ""} ${className}`} style={{ transitionDelay: delay + "ms" }}>
      {children}
    </div>
  );
}

// The opening plays real footage (the same /api/video the sites use), over the light while it loads.
const REELS = ["city lights night aerial", "ocean waves sunset", "coffee pouring slow motion", "mountains clouds aerial", "neon city rain", "forest light fog"];

function Reel() {
  const [clip, setClip] = useState<{ src: string; credit?: string; creditUrl?: string } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const pick = Math.floor(Math.random() * REELS.length);
    fetch(`/api/video?json=1&q=${encodeURIComponent(REELS[pick])}&s=${pick}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => v?.src && setClip(v))
      .catch(() => {});
  }, []);
  if (!clip) return null;
  return (
    <>
      <video className={`hm-reel ${ready ? "ok" : ""}`} src={clip.src} autoPlay muted loop playsInline aria-hidden="true" onLoadedData={() => setReady(true)} />
      {clip.credit && (
        <a className="hm-credit" href={clip.creditUrl} target="_blank" rel="noopener">
          {clip.credit}
        </a>
      )}
    </>
  );
}

export default function Home() {
  const router = useRouter();
  const [line, setLine] = useState("");
  const go = (q: string) => q.trim().length >= 3 && router.push("/create?q=" + encodeURIComponent(q.trim()));

  return (
    <div className="hm">
      <section className="hm-hero">
        <Stage />
        <Reel />
        <div className="mk-veil hm-veil" />
        <header className="mk-top">
          <Link href="/" className="mk-logo">
            <span className="mk-mark">S</span>Site Builder
          </Link>
          <nav className="hm-nav">
            <a href="#looks">Looks</a>
            <a href="#how">How it works</a>
            <Link href="/prompts">Prompts</Link>
            <Link href="/create" className="hm-navcta">
              Make a site
            </Link>
          </nav>
        </header>
        <div className="mk-hero">
          <p className="mk-pill">
            <span /> Free · No account · Your files to keep
          </p>
          <h1>
            Say it in one line.
            <br />
            <em>Get a site that moves.</em>
          </h1>
          <p className="mk-sub">AI writes every word, finds real footage and photographs, and sets the motion. You get a finished, art-directed website in under a minute.</p>
          <form
            className="mk-form"
            onSubmit={(e) => {
              e.preventDefault();
              go(line);
            }}
          >
            <input value={line} onChange={(e) => setLine(e.target.value)} placeholder="A dentist clinic in Islamabad" aria-label="What is your website for?" maxLength={400} />
            <button type="submit" disabled={line.trim().length < 3}>
              Make my site <span>→</span>
            </button>
          </form>
          <div className="mk-examples">
            {EXAMPLES.map((x) => (
              <button key={x} type="button" onClick={() => go(x)}>
                {x}
              </button>
            ))}
          </div>
        </div>
        <a className="hm-cue" href="#looks" aria-label="See the looks">
          <span />
        </a>
      </section>

      <section className="hm-sec" id="looks">
        <Reveal className="hm-head">
          <p className="hm-kicker">Twenty art directions</p>
          <h2>
            Not templates. <em>Directions.</em>
          </h2>
          <p>Each one was designed by hand, with its own type, colour, opening and motion. The AI picks the one that fits your business; switch with one click.</p>
        </Reveal>
        <div className="hm-looks">
          {DIRECTION_IDS.map((id, i) => (
            <Reveal key={id} delay={(i % 4) * 70}>
              <Link href={`/create`} className="hm-look">
                <span className="hm-shot">
                  <img src={`/home/looks/${id}.webp`} alt={`The ${DIRECTIONS[id].name} direction`} loading="lazy" width={960} height={600} />
                </span>
                <b>{DIRECTIONS[id].name}</b>
                <span>{DIRECTIONS[id].note}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="hm-sec" id="how">
        <Reveal className="hm-head">
          <p className="hm-kicker">How it works</p>
          <h2>
            One line in. <em>A whole site out.</em>
          </h2>
        </Reveal>
        <div className="hm-steps">
          {[
            ["01", "Say what it is for", "A dentist in Islamabad, a gym in Karachi, a portfolio. One line is enough."],
            ["02", "The AI makes it", "It writes every word, picks the art direction and finds real video and photographs for your business."],
            ["03", "Make it yours", "Click any words to change them, swap any photo, switch the look, then download your site."],
          ].map(([n, t, b], i) => (
            <Reveal key={n} delay={i * 90} className="hm-step">
              <b>{n}</b>
              <h3>{t}</h3>
              <p>{b}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="hm-sec hm-end">
        <Reveal>
          <h2>
            Ready when <em>you are.</em>
          </h2>
          <Link href="/create" className="hm-btn">
            Make my site <span>→</span>
          </Link>
        </Reveal>
      </section>
    </div>
  );
}
