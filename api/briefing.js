/* Optional Vercel function. Keeps the API key on the server.
   Without ANTHROPIC_API_KEY it answers 503 and the page shows the rules-based briefing. */
const B = require('../js/briefing.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'No API key set' });

  // The browser sends rows, never a prompt, so this can't be used as a free general chatbot.
  const rows = req.body && req.body.rows, sums = (req.body && req.body.sums) || {};
  if (!Array.isArray(rows) || !rows.length || rows.length > B.MAX_ITEMS || JSON.stringify([rows, sums]).length > 20000) {
    return res.status(400).json({ error: 'Send 1 to ' + B.MAX_ITEMS + ' rows' });
  }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 1500,
        messages: [{ role: 'user', content: B.prompt(rows, sums) }]
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!r.ok) return res.status(502).json({ error: 'Claude did not answer' });
    const data = await r.json();
    const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    const ok = B.check(B.parse(text), rows, sums);
    return ok ? res.status(200).json(ok) : res.status(502).json({ error: 'Answer failed checks' });
  } catch (e) {
    return res.status(502).json({ error: 'Claude did not answer' });
  }
};
