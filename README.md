# WorkRadar

A daily briefing for engineering managers. It merges Slack, Jira, GitHub and email into one ranked list and answers four questions on one screen: what needs me now, what is the top work, who is blocked, and what happened today.

All data is invented sample data. There are no live integrations.

## Run it
Double-click `index.html`. Nothing to install.

Run the logic tests with `npm test` (Node 20 or newer).

## Put it online (Vercel)
1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New > Project**, pick the repository, leave every setting as it is, and deploy.
3. Optional, for live AI briefings: add an environment variable `ANTHROPIC_API_KEY` in the project settings, then redeploy. Set a spend limit on that key first, because anyone with the link can press "Rewrite briefing". To change the model, set `ANTHROPIC_MODEL`.

## What the AI does
| Part | Who does it |
|---|---|
| Ranking, scores and the team update | Fixed rules, `js/engine.js` |
| First briefing, item summaries, next steps, drafts | Written by Claude from the sample data, saved in `js/data.js` |
| "Rewrite briefing" | Claude, live, when it is connected. Points with a wrong link or an invented number are dropped. If Claude can't be reached, the app builds one from the ranking and says so |

## Files
- `index.html`, `css/app.css`: page and styles
- `js/data.js`: sample data
- `js/engine.js`: ranking, blocked people, search
- `js/briefing.js`: the AI prompt and the checks on its answer
- `js/app.js`: screens and actions
- `api/briefing.js`: optional server function that holds the API key
- `prompts/`, `CLAUDE.md`: how it was built with AI
- `docs/feature-decisions.md`: what was added or left out, with scores
- `tests/`: 20 logic tests

## Demo states
Use the "Demo state" menu in the footer to show a snoozed item coming back early, and the empty and error screens.

Fonts: Barlow, SIL Open Font License (`fonts/OFL-LICENSE.txt`).
