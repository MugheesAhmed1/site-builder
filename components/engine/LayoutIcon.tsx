import type { LayoutId } from "@/engine/layouts";

// A small drawing of each layout's opening for the maker's layout picker: where the footage sits
// (filled) and where the words go (lines).

const F = { fill: "currentColor", opacity: 0.32 } as const;
const L = { fill: "currentColor" } as const;

const DRAW: Record<LayoutId, React.ReactNode> = {
  film: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="5" y="7" width="18" height="3" rx="1" {...L} />
      <rect x="5" y="12" width="12" height="2" rx="1" {...L} />
      <rect x="5" y="25" width="8" height="1.5" rx=".75" {...L} />
      <rect x="31" y="25" width="12" height="1" {...L} opacity={0.5} />
      <rect x="31" y="25" width="5" height="1" {...L} />
    </>
  ),
  cinema: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="5" y="17" width="20" height="3" rx="1" {...L} />
      <rect x="5" y="22" width="13" height="2" rx="1" {...L} />
    </>
  ),
  billboard: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="3" y="12" width="52" height="8" rx="1" {...L} />
      <rect x="5" y="24" width="38" height="1" {...L} opacity={0.6} />
    </>
  ),
  window: (
    <>
      <rect x="5" y="4" width="22" height="3" rx="1" {...L} />
      <rect x="5" y="9" width="15" height="3" rx="1" {...L} />
      <rect x="5" y="15" width="38" height="13" rx="2" {...F} />
    </>
  ),
  split: (
    <>
      <rect x="4" y="9" width="16" height="3" rx="1" {...L} />
      <rect x="4" y="14" width="12" height="3" rx="1" {...L} />
      <rect x="4" y="21" width="9" height="2" rx="1" {...L} opacity={0.6} />
      <rect x="25" y="2" width="21" height="26" rx="3" {...F} />
    </>
  ),
  masked: (
    <>
      <rect x="6" y="8" width="7" height="14" rx="1" {...F} opacity={0.75} />
      <rect x="15" y="8" width="7" height="14" rx="1" {...F} opacity={0.75} />
      <rect x="24" y="8" width="7" height="14" rx="1" {...F} opacity={0.75} />
      <rect x="33" y="8" width="9" height="14" rx="1" {...F} opacity={0.75} />
    </>
  ),
  letterbox: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="0" y="0" width="48" height="6" rx="1" {...L} />
      <rect x="0" y="24" width="48" height="6" rx="1" {...L} />
      <rect x="14" y="13" width="20" height="3" rx="1" {...L} />
    </>
  ),
  portal: (
    <>
      <circle cx="24" cy="15" r="8" {...F} opacity={0.6} />
      <rect x="3" y="13" width="10" height="4" rx="1" {...L} />
      <rect x="35" y="13" width="10" height="4" rx="1" {...L} />
    </>
  ),
  columns: (
    <>
      <rect x="1" y="-2" width="14" height="30" rx="2" {...F} />
      <rect x="17" y="3" width="15" height="30" rx="2" {...F} opacity={0.5} />
      <rect x="34" y="-4" width="13" height="30" rx="2" {...F} />
      <rect x="5" y="20" width="20" height="3" rx="1" {...L} />
    </>
  ),
  cover: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="6" y="4" width="36" height="6" rx="1" {...L} />
      <rect x="5" y="20" width="16" height="3" rx="1" {...L} />
      <rect x="32" y="18" width="11" height="1.4" {...L} />
      <rect x="32" y="21" width="11" height="1.4" {...L} />
      <rect x="32" y="24" width="11" height="1.4" {...L} />
    </>
  ),
  reel: (
    <>
      <rect x="4" y="10" width="17" height="3" rx="1" {...L} />
      <rect x="4" y="15" width="12" height="3" rx="1" {...L} />
      <rect x="28" y="2" width="13" height="26" rx="4" {...F} opacity={0.6} />
    </>
  ),
  horizon: (
    <>
      <rect x="14" y="4" width="20" height="3" rx="1" {...L} />
      <rect x="18" y="9" width="12" height="2" rx="1" {...L} opacity={0.6} />
      <path d="M2 30 V22 Q24 12 46 22 V30 Z" {...F} opacity={0.6} />
    </>
  ),
  ticker: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="4" y="3" width="6" height="2.6" rx="1" {...L} />
      <rect x="5" y="15" width="19" height="3" rx="1" {...L} />
      <rect x="0" y="24" width="48" height="6" rx="1" {...L} opacity={0.75} />
    </>
  ),
  mosaic: (
    <>
      <rect x="2" y="9" width="21" height="19" rx="2" {...F} opacity={0.6} />
      <rect x="25" y="9" width="10" height="9" rx="2" {...F} />
      <rect x="37" y="9" width="9" height="9" rx="2" {...L} opacity={0.75} />
      <rect x="25" y="20" width="10" height="8" rx="2" {...L} />
      <rect x="37" y="20" width="9" height="8" rx="2" {...F} />
      <rect x="2" y="3" width="18" height="3" rx="1" {...L} />
    </>
  ),
  chapters: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <rect x="5" y="18" width="18" height="3" rx="1" {...L} />
      <rect x="41" y="10" width="4" height="1.4" {...L} />
      <rect x="39" y="14" width="6" height="1.4" {...L} />
      <rect x="41" y="18" width="4" height="1.4" {...L} />
    </>
  ),
  living: (
    <>
      <rect x="0" y="0" width="48" height="30" rx="3" {...F} />
      <path d="M0 24 L14 13 L22 19 L32 9 L48 22 L48 30 L0 30 Z" {...F} />
      <rect x="14" y="12" width="20" height="3" rx="1" {...L} />
      <rect x="19" y="17" width="10" height="2" rx="1" {...L} opacity={0.7} />
    </>
  ),
  stage: (
    <>
      <ellipse cx="31" cy="27" rx="9" ry="2" {...F} />
      <circle cx="31" cy="9" r="3.4" {...L} />
      <rect x="27.5" y="13" width="7" height="12" rx="3" {...L} />
      <rect x="4" y="9" width="15" height="3" rx="1" {...L} opacity={0.6} />
      <rect x="4" y="14" width="11" height="3" rx="1" {...L} opacity={0.6} />
    </>
  ),
  orbit: (
    <>
      <circle cx="24" cy="15" r="12" fill="none" stroke="currentColor" strokeOpacity={0.45} strokeDasharray="2 2" />
      <circle cx="24" cy="9" r="3" {...L} />
      <rect x="21" y="12.5" width="6" height="10" rx="3" {...L} />
      <rect x="2" y="13" width="6" height="3" rx="1" {...L} opacity={0.6} />
      <rect x="40" y="13" width="6" height="3" rx="1" {...L} opacity={0.6} />
    </>
  ),
};

export function LayoutIcon({ id }: { id: LayoutId }) {
  return (
    <svg viewBox="0 0 48 30" width="40" height="25" aria-hidden="true" style={{ overflow: "hidden", borderRadius: 4 }}>
      {DRAW[id]}
    </svg>
  );
}
