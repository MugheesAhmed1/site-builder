# Motion prompts

Fifty original build prompts for motion-rich websites, filed by business type. Each one is a complete brief that an AI coding tool (Claude, Cursor, Bolt, Lovable, v0, Google AI Studio) can turn into a finished site in one go: the design tokens (exact colours, fonts, sizes), every section with real copy, one signature scroll or interactive moment, the motion rules (easings, durations, reduced motion), the responsive rules and the deliverable.

They were written in the style of the prompt libraries on sites such as motionsites.ai (studied for structure and level of detail only). Every brand, line of copy, palette and interaction here is original.

| Folder | Prompts |
| --- | --- |
| portfolio | Ines Kovač (product designer), Darius Okafor (creative developer), Mara Lind (photographer), Theo Vance (3D motion artist), Yusuf Arslan (architect) |
| saas-tech | Ledgerline, Relaykit, Tessellate, Quietbox, Fieldnote |
| ai-products | Lumen Labs, Parley, Echoform, Synthwork |
| restaurant-food | Ember & Ash, Kōji, Morrow, Citrine, Nightjar |
| real-estate | Halden Residences, Casa Solenne, Keystone Homes, Atrium |
| ecommerce-fashion | Sable, Orbit Audio, Petalwick, Kinetic Run Co. |
| agency-creative | Field Office, Afterglow, Northbound Films, Signal & Noise |
| finance-crypto | Meridian, Flux Pay, Tidepool, Penny Jar |
| health-wellness | Clearview Dental, Still Water, Haven, Forma |
| travel-hospitality | Salt & Cedar, Atlas Trails, Kumo, Driftwood |
| automotive-industry | Voltra Motors, Ridgeback Construction, Axial Robotics |
| 3d-interactive | Orrery, Terrarium, Glasswing, Pulse Arena |

## File format

```
Title: <Brand> — <descriptor>
Category: <category>
Type: <kind of site>
Tags: <style tags>
Mood: <one line>

<the prompt>
```

## How the site uses them

- `scripts/build-prompts.mjs` reads this folder into `lib/prompts.gen.json` and copies the files (plus one zip of all of them) to `public/prompts/`. It runs before `dev` and `build`.
- `/prompts` on the site lists them by category: read, copy or download any prompt, or download all fifty.
- Each prompt is also a template: `lib/prompt-templates.ts` gives it a look, layout, accent, opening words and footage searches on the engine, and **Use as template** opens it at `/create?template=<id>` as a finished, editable site.
- The prompt writer at the top of `/prompts` turns a few lines into a new, deeper scroll-film prompt by our own rules (`lib/prompt-film-writer.ts`, `/api/prompt`, no AI service); its shape is set out in `docs/PROMPT-RULES.md`.

To add a prompt: write the file in the right folder, add its entry to `TEMPLATES` in `lib/prompt-templates.ts`, and run `npm test` (every prompt must have a template, and every template a prompt).
