"use client";

import { useMemo, useState } from "react";
import { auditHtml, seoPass, type CheckStatus } from "@/engine/seo";
import { LIMITS, seoDescription, seoTitle, siteUrl, topicOf } from "@/engine/seo-head";
import type { SiteSpec } from "@/engine/types";
import "./seo-panel.css";

// The editor's SEO panel: the score, how the site shows in a search result, the search settings
// (phrase, title, description, address), and every section's checks. The automatic pass
// (engine/seo.ts) already ran before the person first saw the site; "Check and fix again" reruns
// it after edits. The checks read the same HTML the preview shows, so they update as you type.

const MARK: Record<CheckStatus, string> = { pass: "✓", fixed: "✓", warn: "!", you: "•" };
const SAY: Record<CheckStatus, string> = { pass: "Passes", fixed: "Fixed for you", warn: "Needs a fix", you: "Needs your details" };

export default function SeoPanel({ spec, html, update }: { spec: SiteSpec; html: string; update: (s: SiteSpec) => void }) {
  const report = useMemo(() => (html ? auditHtml(html, spec, spec.seo?.fixes) : null), [html, spec]);
  const [open, setOpen] = useState<string | null>(null);
  const [flash, setFlash] = useState("");
  if (!report) return null;
  const seo = spec.seo ?? {};
  const set = (k: "title" | "description" | "keyword" | "url", v: string) => update({ ...spec, seo: { ...seo, [k]: v || undefined } });
  const title = seoTitle(spec);
  const description = seoDescription(spec);
  const url = siteUrl(spec);
  const host = url ? url.replace(/^https?:\/\//, "") : "your-site.com";
  const rerun = () => {
    const before = spec.seo?.fixes?.length ?? 0;
    const { spec: next, report: r } = seoPass(spec);
    update(next);
    const n = (next.seo?.fixes?.length ?? 0) - before;
    setFlash(n > 0 ? `Fixed ${n} thing${n > 1 ? "s" : ""}. Score ${r.score}.` : `Nothing left that rules can fix. Score ${r.score}.`);
    setTimeout(() => setFlash(""), 5000);
  };
  const tone = report.score >= 90 ? "good" : report.score >= 70 ? "ok" : "low";
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

  return (
    <aside className="mk-edit seo" aria-label="SEO">
      <div className={`seo-score ${tone}`}>
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15.9" pathLength="100" className="seo-track" />
          <circle cx="18" cy="18" r="15.9" pathLength="100" className="seo-fill" strokeDasharray={`${report.score} 100`} />
        </svg>
        <div>
          <b>{report.score}</b>
          <span>SEO score</span>
        </div>
        <p>
          {count(report.counts.pass + report.counts.fixed, "check")} pass{report.counts.fixed ? `, ${report.counts.fixed} fixed for you` : ""}
          {report.counts.warn ? `, ${count(report.counts.warn, "fix")} to make` : ""}
          {report.counts.you ? `, ${report.counts.you} need${report.counts.you === 1 ? "s" : ""} your details` : ""}.
        </p>
      </div>
      <button className="seo-rerun" onClick={rerun}>
        Check and fix again
      </button>
      {flash && (
        <p className="mk-note seo-flash" role="status">
          {flash}
        </p>
      )}

      <div className="seo-serp" aria-label="How it shows in search">
        <span className="seo-url">{host}</span>
        <span className="seo-title">{title}</span>
        <span className="seo-desc">{description}</span>
      </div>

      <label className="mk-field">
        <span>Search phrase people type to find you</span>
        <input value={seo.keyword ?? ""} placeholder={topicOf({ ...spec, seo: { ...seo, keyword: undefined } }) || "e.g. juice bar"} onChange={(e) => set("keyword", e.target.value)} />
      </label>
      <label className="mk-field">
        <span>
          Title in search results <em className={title.length > LIMITS.title[1] ? "seo-over" : ""}>{title.length} / {LIMITS.title[1]}</em>
        </span>
        <input value={seo.title ?? ""} placeholder={seoTitle({ ...spec, seo: { ...seo, title: undefined } })} onChange={(e) => set("title", e.target.value)} />
      </label>
      <label className="mk-field">
        <span>
          Description under it <em className={description.length > LIMITS.description[1] ? "seo-over" : ""}>{description.length} / {LIMITS.description[1]}</em>
        </span>
        <textarea rows={3} value={seo.description ?? ""} placeholder={seoDescription({ ...spec, seo: { ...seo, description: undefined } })} onChange={(e) => set("description", e.target.value)} />
      </label>
      <label className="mk-field">
        <span>Your site&apos;s address (for the canonical link and sitemap.xml)</span>
        <input value={seo.url ?? ""} placeholder="https://your-site.com" inputMode="url" onChange={(e) => set("url", e.target.value)} />
      </label>
      <p className="mk-note">Leave a box empty and the rules write it from your site. The download includes robots.txt, and sitemap.xml once the address is set.</p>

      <span className="mk-label">Every section</span>
      <ol className="seo-parts">
        {report.sections.map((sec) => {
          const worst = sec.checks.some((c) => c.status === "warn") ? "warn" : sec.checks.some((c) => c.status === "you") ? "you" : sec.checks.some((c) => c.status === "fixed") ? "fixed" : "pass";
          const shown = open === sec.id;
          return (
            <li key={sec.id} className={`seo-part ${worst}`}>
              <button aria-expanded={shown} onClick={() => setOpen(shown ? null : sec.id)}>
                <i aria-hidden="true">{MARK[worst]}</i>
                <span>{sec.name}</span>
                <b>{sec.score}</b>
              </button>
              {shown && (
                <ul>
                  {sec.checks.map((c) => (
                    <li key={c.id} className={c.status}>
                      <i aria-label={SAY[c.status]}>{MARK[c.status]}</i>
                      <div>
                        <span>{c.label}</span>
                        <small>{c.status === "fixed" ? `Fixed for you. ${c.note}` : c.note}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>

      {!!spec.seo?.fixes?.length && (
        <details className="seo-log">
          <summary>What the SEO pass changed ({spec.seo.fixes.length})</summary>
          <ul>
            {spec.seo.fixes.map((f, i) => (
              <li key={i}>{f.note}</li>
            ))}
          </ul>
        </details>
      )}
    </aside>
  );
}
