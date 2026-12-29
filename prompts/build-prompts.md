# Build prompts

These are the build steps written as prompts, in the format from the Week 11 class: small steps, each with a "done when" list. They rebuild this app from an empty folder in Claude Code. Start by copying `CLAUDE.md` into the folder.

## 1. Overview, MVP and style
> Build WorkRadar, a web app for an engineering manager with 7 reports. Her work is spread over Slack, Jira, GitHub and email. In under two minutes she must know what needs her now, the top work for today, who is blocked and what happened today.
>
> MVP: a Today screen, a ranked priority feed, an item page, search, and three actions: assign, mark done, snooze. Use sample data. Plain HTML, CSS and JavaScript with no build step.
>
> Style: nautical chart. White and shallow blue, magenta only for urgent, sand only for stuck. Barlow type. No card grid.

Done when: `index.html` opens with a double click, and all four questions are answered on the first screen.

## 2. Sample data
> Write 14 items for one Checkout team on Tuesday 15 December 2026 at 15:40. Each item merges messages from two or more tools where that is realistic. Include one crisis, one release blocked by a review, one customer email nobody owns, one person blocked by another team, and two people blocked by the manager herself. Use invented names only.

Done when: every item has a summary, a next step and the messages it came from.

## 3. Ranking
> Write a pure scoring function from 0 to 100: impact 30, time left 25, people blocked 20, needs the manager 15, no reply for a day 10. Return each part with a reason in plain words. 60 and up is "Act now", 35 and up is "Today". A blocked release with no reply for a day is always "Act now". Add tests.

Done when: tests pass and any score can be explained by its parts.

## 4. Actions
> Add assign, mark done and snooze, with undo. Snoozing must not hide blocked people, and a new message must end a snooze early. When the manager records a decision, anyone waiting on her becomes unblocked.

Done when: every action updates the briefing status, the blocked list and today's log.

## 5. AI briefing
> Send the ranked items to Claude and ask for a headline and 3 or 4 points. Each point must cite item ids. Reject anything that cites an unknown id or uses a number that is not in the facts. If Claude is unavailable, build the briefing from the ranking and say so.

Done when: the app is useful with AI switched off.

## 6. Empty and error states
> Add states for: nothing left to do, no search results, an empty filter, one tool disconnected, Claude unavailable, and nothing loading. Each says what happened and gives one action.

Done when: each state can be opened from the "Demo state" menu.

## 7. Decide what to add next
> List ideas that could be added to the first version. Score each idea from 1 to 5 on: answers one of the four questions (40%), helps the manager act or trust the list (30%), keeps the app simple (30%). Build only what scores 3.5 or more.

Done when: every idea has a score and a decision in `docs/feature-decisions.md`.
