# WorkRadar: rules for any AI agent working in this repo

## What this is
A daily briefing for engineering managers. It answers four questions on one screen: what needs me now, what is the top work, who is blocked, what happened today.

## Product rules (do not break these)
1. One piece of work is one item, however many tools mention it. Never list raw notifications.
2. Fixed rules in `js/engine.js` set the ranking. AI never sets or changes a score.
3. Every AI point cites a real item, and every number in it must be in that item's facts. `check()` in `js/briefing.js` drops the rest.
4. Snoozing hides an item, not the people blocked by it. A new message ends the snooze early.
5. A score can only move for a reason shown on screen. A comment alone never raises it.
6. WorkRadar drafts messages. It never sends them.
7. Items marked `private` never appear in the team update.
8. If one tool fails, keep showing the others and say what is missing.

## Before adding a feature
Score it in `docs/feature-decisions.md`. Below 3.5, leave it out.

## Code rules
- Plain HTML, CSS and JavaScript. No build step, no framework. `index.html` must work when double-clicked.
- `engine.js` stays pure: no page access, no network, `now` is always passed in.
- Escape every value before it goes into HTML with `esc()`.
- API keys live only in server environment variables. Never in `js/`.
- Run `npm test` after any change to `engine.js`, `briefing.js` or `api/`.

## Words and look
- Plain, short sentences. Buttons say what they do. Errors say what broke and what to do.
- Colours: blue for normal, magenta only for urgent work and decisions, sand only for something stuck (blocked people, a tool that stopped), green only for "finished".
- Every button is at least 44px tall. Everything works by keyboard and at 390px wide.
