// The site builder's settings (app/api/build). Claude writes the whole page from our prompt.
// Nothing here runs unless ANTHROPIC_API_KEY is set on the server (Vercel environment variables,
// never the repository).

/** Whether a key is set on the server. */
export const builderOn = () => !!(process.env.ANTHROPIC_API_KEY ?? "").trim();

/** The model that writes the sites: BUILDER_MODEL, else Claude Opus 5.5. */
export const builderModel = () => (process.env.BUILDER_MODEL ?? "").trim() || "claude-opus-5-5";

/** Sites a day, per server instance (BUILDER_DAILY_CAP, default 50). */
const cap = () => Math.max(0, Math.floor(Number(process.env.BUILDER_DAILY_CAP) || 50));
let day = "";
let used = 0;

/** Takes one of today's sites; false when the cap is reached. */
export function takeDailySlot(now = new Date()): boolean {
  const d = now.toISOString().slice(0, 10);
  if (d !== day) {
    day = d;
    used = 0;
  }
  if (used >= cap()) return false;
  used += 1;
  return true;
}

export const BUILDER_SYSTEM = `You are the lead front-end engineer and art director of a studio that ships award-winning, motion-rich websites. You receive a complete build prompt and you build exactly that website.

Output rules:
- Answer with one complete HTML document and nothing else: start with <!DOCTYPE html> and end with </html>. No markdown fences, no commentary before or after.
- Everything inline in that one file: CSS in <style>, JavaScript in <script type="module"> where needed. External resources only from the URLs the prompt names, Google Fonts, and these CDNs: cdn.jsdelivr.net, unpkg.com.
- Follow the prompt exactly: its copy word for word, its colour tokens, fonts, sizes, layer stack, scroll windows, easings, phone layout, reduced motion and acceptance checklist. Where an asset URL is a placeholder, use the free stock fallback the prompt names or a tasteful CSS or canvas stand-in that keeps the composition, never a broken image.
- The page must work on its own when opened from a file: no build step, no server.
- Accessible and fast: semantic landmarks, alt text, visible focus, no layout shift, animate only transform and opacity, pause work that is off screen.`;
