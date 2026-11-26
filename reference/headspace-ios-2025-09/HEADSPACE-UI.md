# Headspace iOS (Sep 2025): UI reference for Shellwe

118 screenshots from Mobbin, in this folder as `Headspace iOS Sep 2025 NNN.png`.
They are a **reference only**, used when Yelim asks for a "Headspace-like" screen.
Shellwe's own design system (tokens, Host Grotesk + Riant Display, lime accent, monotone
machine renders) always wins. Borrow Headspace's *structure, pacing and tone*, not its
colours, illustrations or brand.

The screenshots are third-party and not committed to git (see `.gitignore`). This file is.

## Screen index

| Flow | Screens | What to look at |
|---|---|---|
| Breathe-in splash | 001–002 | Full-bleed orange "sun" rising/falling with the logo face while "Breathe in / out" |
| Welcome + sign-up | 003–007 | Hero illustration in a coloured top half with a curved bottom edge; title, one-line sub; primary blue pill + soft secondary pill |
| Value carousel | 008–009 | Big left-aligned headline, 2-line body, page dots, illustration bleeding off the bottom |
| Onboarding quiz | 010–011, 017–018, 083–086 | Question as a centred title; answers are full-width soft pills with a radio on the right; CTA disabled until picked; "1/7" counter + X |
| Personality result | 016, 019–021 | "Thinking carefully…" interstitial, then "Your style is… The Calm Explorer" reveal on a saturated hero |
| Trial / paywall | 013–015 | Vertical timeline (Today → In 12 days → In 14 days) with icons on a progress rail; Annual/Monthly segmented pill |
| Course page | 023, 036, 046–053 | Hero art with round back button; title + heart + share; meta line with icon; "Choose your teacher" as avatar + pill rows; numbered session dots (done = green check, current = blue play); "Download all sessions" toggle; Techniques rows; Related tiles; sticky "Next Session" CTA |
| Player | 024–029, 076 | Full-screen warm gradient (yellow → orange) with the sun; title + "Session 1" centred; big dark round play/pause; scrubber with times; small icon row (captions, settings, share); bottom sheet "Choose a length" (3/5/10 min pills) + toggles |
| Post-session | 030–035 | "Let's take a moment to check in, Alex"; "How'd it go?" answer pills; encouragement text; stat cards (Minutes meditated 5, Run streak 1) with a quote; heart / share / Finish |
| Today (home) | 037–039, 042, 112 | Greeting ("Good Evening, Alex") + section headline ("Start your day"); a **vertical timeline of cards** down the left (check = done, orange dot = now, empty ring = later); time-of-day groups ("Your afternoon lift", "At night"); each card: title, type icon + label, duration, "…" and art on the right |
| Explore | 054–062, 070–072 | Search pill; 2×2 category buttons (Meditate, Sleep, Move, Focus) with coloured icons; Featured Collection banner; Guided Programs as gradient cards with a person cut-out; All Collections as text-left / art-right cards |
| Search | 057–059 | Empty state illustration "Explore the library"; results as list rows with square art, title, type icon + duration, chevron |
| Program | 063–069 | "Your plan for" header with avatar; Part 1/2/3 accordions with tag chips; session cards with "Up Next" tag; leave-program sheet + confirm dialog |
| Podcast / collection | 071–075 | Collection title over warm-grey header; 2-column art grid; episode cards with small blue play + duration |
| Profile | 077–082, 087–088 | Avatar on a colourful illustrated header; Stats with tiny icons (5 minutes / 15 minutes / 3 sessions); Run streak with a hide toggle; Guest Pass promo card; My progress chart with Stress/Anxiety pills; Activity History grouped by date |
| Settings + account | 089–099, 101–111, 113–117 | Plain list rows with chevrons; Account fields with blue EDIT/MANAGE links; edit field + SAVE/CANCEL; cancellation flow with offers; dark navy Bedtime Reminders with toggles + time wheel; language list; offline downloads empty state; logout confirm |

## Patterns worth borrowing

- **Warm, soft surfaces.** Off-white background, cards on a warm light grey, big radii (cards ~16–20px, buttons full pills). Very few lines; separation comes from card fills.
- **Hero top half with a curved bottom edge.** A coloured illustration area whose bottom edge is a big arc, with the title and body underneath on white. Used for welcome, quiz, results, check-ins, cancellation.
- **One primary pill at the bottom.** Full width, ~52px, always in the same place; a soft secondary pill under it ("Log in", "Maybe later", "Cancel").
- **Answer pills, not radio lists.** Full-width soft pills with the radio on the right; the selected one fills its radio and the CTA wakes up.
- **Progress as a vertical timeline.** Today's plan and the trial explainer both hang cards off a thin rail with status dots (done / now / later).
- **Session progress as numbered dots.** Done = filled check, current = play, upcoming = outlined.
- **Meta line = small icon + type + duration.** "◁ Course · 3–10 min", "▷ Video · 1 min". Consistent everywhere.
- **Teacher / option pickers as stacked pills** with an avatar to the left; selected pill fills dark.
- **Bottom sheets for options** ("Choose a length", "View program overview / Leave program"), with a grab bar.
- **Encouraging check-ins after a session**: one question, 3–4 answer pills, a kind response, then stats.
- **Copy tone**: first name, short, warm, no pressure ("You just finished your first exercise — great job.", "Got a minute to try it?").

## How to translate into Shellwe

| Headspace | Shellwe equivalent |
|---|---|
| Orange sun / blob illustrations | The mascot (turtle) and monotone machine renders; hex shapes from the logo |
| Blue primary button | `inverse` black pill (or `accent` lime where the action means "tap") |
| Warm grey cards | `surface-100` |
| Warm yellow → orange player | Dark `stage` story player (already Shellwe's pattern) |
| Course page + sessions | Machine page / routine page + exercise steps |
| Today timeline | Today's routine (Pull Day) as a timeline of exercises |
| Post-session check-in | End card after a guide ("Shell Yeah!") + optional "How'd it go?" |
| Stats / streaks | Avoid streak pressure (Shellwe principle: calm, no scoreboards); simple counts are fine |
| Headline fonts | Riant Display for titles, Host Grotesk for everything else |
