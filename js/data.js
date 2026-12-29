/* Sample data. Every person, customer and number here is invented.
   One item = one piece of work, already merged from Slack, Jira, GitHub and Email. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.WR_DATA = make();
})(typeof self !== 'undefined' ? self : this, function () {
  // The demo clock is fixed so rankings and "in 50m" labels are the same on every run.
  const NOW = '2026-12-15T15:40', DAY_START = '2026-12-15T09:00';

  const me = { id: 'priya', name: 'Priya Nair', role: 'Engineering manager, Checkout' };

  const people = [
    { id: 'ananya', name: 'Ananya Rao', role: 'Backend' },
    { id: 'sara', name: 'Sara Thomas', role: 'Frontend' },
    { id: 'kabir', name: 'Kabir Shah', role: 'Platform' },
    { id: 'dev', name: 'Dev Patel', role: 'Mobile' },
    { id: 'meera', name: 'Meera Iyer', role: 'QA' },
    { id: 'rohan', name: 'Rohan Das', role: 'Design' },
    { id: 'arjun', name: 'Arjun Mehta', role: 'Backend' }
  ];

  const sources = [
    { id: 'slack', name: 'Slack' },
    { id: 'jira', name: 'Jira' },
    { id: 'github', name: 'GitHub' },
    { id: 'email', name: 'Email' }
  ];

  // impact: critical | customer | release | normal | internal (points live in engine.js)
  // doneAs: title once finished.
  // private: stays out of the team update. linked: other items this one affects.
  const items = [
    {
      id: 'wr-1', doneAs: 'Duplicate refunds are fixed', linked: [{ id: 'wr-9', doneAs: 'Webhook events are no longer lost', linked: [{ id: 'wr-3', doneAs: 'Halden Foods has a reply', why: 'The customer this probably affected' }, { id: 'wr-1', why: 'Ananya paused this work to fix the refunds' }],
      why: 'Paused while Ananya works on this' }],
      options: [
        { name: 'Pause card refunds only', draft: 'Hi Ananya, please pause card refunds only before the 16:30 run and leave wallet refunds on. Tell me once it is paused, and send me the list of the 41 customers so Support can write to them.' },
        { name: 'Pause all refunds', draft: 'Hi Ananya, please pause all refunds before the 16:30 run. I will tell Support that about 300 correct refunds will be late. Tell me once it is paused, and send me the list of the 41 customers.' }
      ],
      title: 'Refund job is paying some customers twice', owner: 'ananya',
      impact: 'critical', due: '2026-12-15T16:30', dueWhat: 'Next payout run',
      needsYou: 'Choose what to pause: all refunds, or card refunds only',
      blocked: { by: 'you', on: 'your decision on what to pause', since: '2026-12-15T13:05', who: ['ananya'] },
      lastReply: '2026-12-15T15:05',
      summary: 'The nightly refund job ran twice after a retry, so 41 customers got their money back two times. Ananya has a fix in review. She can stop the next run now, but pausing every refund also stops about 300 correct ones.',
      next: 'Pause card refunds only. All 41 duplicates are card refunds, so wallet refunds can keep running.',
      draftTo: 'Ananya on Slack',
      draft: 'Hi Ananya, please pause card refunds only before the 16:30 run and leave wallet refunds on. Tell me once it is paused, and send me the list of the 41 customers so Support can write to them.',
      signals: [
        { src: 'slack', ref: '#payments-alerts', who: 'Alert bot', at: '2026-12-15T12:48', text: 'Refund total is 2x the expected amount for batch 7731.' },
        { src: 'jira', ref: 'PAY-482', who: 'Ananya Rao', at: '2026-12-15T13:02', text: 'Raised as highest priority. 41 customers affected, all card refunds.' },
        { src: 'slack', ref: '#checkout-team', who: 'Ananya Rao', at: '2026-12-15T13:05', text: '@Priya do we pause all refunds or only cards? I need an answer before the 16:30 run.' },
        { src: 'github', ref: 'PR #918', who: 'Ananya Rao', at: '2026-12-15T15:05', text: 'Opened: make the refund job safe to retry. Tests are passing.' }
      ]
    },
    {
      id: 'wr-2', doneAs: 'Release 4.12 has its code review', linked: [{ id: 'wr-8', doneAs: 'Checkout page speed is back to normal', linked: [{ id: 'wr-2', why: 'Waiting on Kabir while he works on this' }],
      why: 'Why Kabir has not done the review' }, { id: 'wr-7', linked: [{ id: 'wr-2', why: 'Same release' }],
      why: 'Also needed for release 4.12' }],
      title: 'Release 4.12 is held up by one code review', owner: 'sara',
      impact: 'release', due: '2026-12-15T18:00', dueWhat: 'Release cut-off',
      blocked: { by: 'kabir', on: 'a review of the tax rounding fix', since: '2026-12-14T16:10', who: ['sara', 'meera'] },
      lastReply: '2026-12-15T10:12',
      summary: 'The tax rounding fix is the last change needed for 4.12. It has waited on Kabir for almost a day because he is working on the slow checkout page. Meera cannot start final testing until it is merged.',
      next: 'Ask Kabir to review now, or move the review to Arjun, who knows this code.',
      draftTo: 'Kabir on Slack',
      draft: 'Hi Kabir, PR #904 is the last thing holding release 4.12, and the cut-off is 18:00. Can you review it in the next 30 minutes? If the slow checkout work needs you, tell me and I will ask Arjun to take the review.',
      signals: [
        { src: 'github', ref: 'PR #904', who: 'Sara Thomas', at: '2026-12-14T16:10', text: 'Review requested from Kabir Shah. 2 files changed.' },
        { src: 'jira', ref: 'PAY-455', who: 'Meera Iyer', at: '2026-12-15T09:30', text: 'Final testing for 4.12 is on hold until #904 is merged.' },
        { src: 'slack', ref: '#checkout-team', who: 'Sara Thomas', at: '2026-12-15T10:12', text: 'Kabir, any chance of a look at #904 this morning?' }
      ]
    },
    {
      id: 'wr-3', linked: [{ id: 'wr-9', why: 'Probably what caused the failed payouts' }],
      title: 'Halden Foods wants a call about failed payouts', owner: null,
      impact: 'customer', due: '2026-12-16T11:00', dueWhat: 'Customer asked for a call by',
      needsYou: 'Pick someone to own the reply', needsOwner: true,
      blocked: null, lastReply: '2026-12-14T13:20',
      summary: 'Halden Foods had three failed payouts last week and asked for a call before Wednesday 11:00. Nobody has replied and nobody owns it. The failures look like the dropped webhook events Ananya is already fixing.',
      next: 'Give this to Arjun. He has one open item, it is not urgent, and he worked on payouts last quarter.',
      draftTo: 'Halden Foods by email',
      draft: 'Hello, thank you for waiting, and I am sorry about the failed payouts. We think we know the cause and would like to walk you through it. Does Wednesday at 10:00 work for a 20 minute call?',
      signals: [
        { src: 'email', ref: 'Payouts failing again', who: 'Halden Foods', at: '2026-12-14T13:20', text: 'This is the third failed payout in a week. Can we speak to someone before Wednesday 11:00?' },
        { src: 'jira', ref: 'SUP-209', who: 'Support desk', at: '2026-12-14T13:41', text: 'Customer escalation. No owner set.' }
      ]
    },
    {
      id: 'wr-4', doneAs: 'Mobile testing is running again', title: 'Mobile testing stopped because wallet sandbox keys expired', owner: 'dev',
      impact: 'release', due: '2026-12-16T18:00', dueWhat: 'Mobile build due',
      blocked: { by: 'IT Security', on: 'new sandbox keys', since: '2026-12-14T11:00', who: ['dev'] },
      lastReply: '2026-12-14T11:25',
      summary: 'Dev cannot test wallet payments without new sandbox keys. IT Security has had the request for over a day with no reply. The mobile build is due tomorrow evening.',
      next: 'Contact the IT Security lead directly. The request is in a general queue.',
      draftTo: 'IT Security lead by email',
      draft: 'Hello, our wallet sandbox keys expired on Monday and mobile testing has stopped. Request IT-1187 has been open since 11:00 yesterday. Could someone issue new keys today? Our build is due tomorrow at 18:00.',
      signals: [
        { src: 'slack', ref: '#it-help', who: 'Dev Patel', at: '2026-12-14T11:00', text: 'Wallet sandbox keys expired. Can we get new ones please?' },
        { src: 'jira', ref: 'IT-1187', who: 'Dev Patel', at: '2026-12-14T11:25', text: 'Request opened with IT Security. Status: waiting.' }
      ]
    },
    {
      id: 'wr-5', doneAs: 'Saved cards design is chosen', options: [
        { name: 'Version A', draft: 'Hi Rohan, thanks for testing both. Let us go with A this sprint so it is ready for planning, and add card names next. Can you write up the rename part as its own ticket?' },
        { name: 'Version B', draft: 'Hi Rohan, thanks for testing both. Let us go with B, since 6 of 8 test users asked to rename cards. Please bring a rough size to planning tomorrow at 12:00.' }
      ],
      title: 'Saved cards screen needs your pick of two versions', owner: 'rohan',
      impact: 'normal', due: '2026-12-16T12:00', dueWhat: 'Sprint planning',
      needsYou: 'Approve version A or version B',
      blocked: { by: 'you', on: 'your design sign-off', since: '2026-12-15T11:15', who: ['rohan'] },
      lastReply: '2026-12-15T11:15',
      summary: 'Rohan has two versions of the saved cards screen. A is quicker to build. B lets people rename cards, which 6 of 8 test users asked for. He needs a choice before planning tomorrow.',
      next: 'Choose A for this sprint and add card names as a follow-up.',
      draftTo: 'Rohan on Slack',
      draft: 'Hi Rohan, thanks for testing both. Let us go with A this sprint so it is ready for planning, and add card names next. Can you write up the rename part as its own ticket?',
      signals: [
        { src: 'slack', ref: '#checkout-design', who: 'Rohan Das', at: '2026-12-15T11:15', text: 'Two versions ready, @Priya. I need a pick before planning tomorrow at 12.' },
        { src: 'jira', ref: 'PAY-470', who: 'Rohan Das', at: '2026-12-15T11:16', text: 'Moved to Waiting for approval.' }
      ]
    },
    {
      id: 'wr-6', private: true, options: [{ name: 'I have sent it', done: true }],
      title: 'Interview feedback for the backend candidate is late', owner: 'priya',
      impact: 'internal', due: '2026-12-14T18:00', dueWhat: 'Feedback due',
      needsYou: 'Write your feedback',
      blocked: null, lastReply: '2026-12-15T09:05',
      summary: 'You are the last interviewer who has not sent feedback. Recruiting cannot make a decision without it, and the candidate has another offer.',
      next: 'Send four lines today: your rating, one strength, one concern, and hire or no hire.',
      draftTo: 'Recruiting by email',
      draft: 'Hello, sorry for the delay. My rating is ___. Strength: ___. Concern: ___. My recommendation is ___.',
      signals: [
        { src: 'email', ref: 'Feedback reminder', who: 'Recruiting', at: '2026-12-15T09:05', text: 'Yours is the last scorecard. The candidate has another offer and needs an answer this week.' }
      ]
    },
    {
      id: 'wr-7', title: 'Regression tests for split payments', owner: 'meera',
      impact: 'release', due: '2026-12-15T20:00', dueWhat: 'Needed for 4.12',
      blocked: null, lastReply: '2026-12-15T14:30',
      summary: 'Meera has finished 18 of 24 tests and nothing has failed so far. She expects to finish this evening.',
      next: 'No action needed from you.',
      signals: [
        { src: 'jira', ref: 'PAY-461', who: 'Meera Iyer', at: '2026-12-15T14:30', text: '18 of 24 done, all passing. Finishing the rest today.' }
      ]
    },
    {
      id: 'wr-8', title: 'Checkout page is slower since Monday\'s deploy', owner: 'kabir',
      impact: 'customer', due: '2026-12-16T17:00', dueWhat: 'Target',
      blocked: null, lastReply: '2026-12-15T14:52',
      summary: 'Slow page loads went from 1.9s to 2.8s after Monday\'s deploy. Kabir traced it to a new fraud check that runs before the page appears. He is moving it to run after.',
      next: 'No action needed, but this is why Kabir has not reviewed the release fix.',
      signals: [
        { src: 'slack', ref: '#checkout-team', who: 'Kabir Shah', at: '2026-12-15T10:40', text: 'Page load is 2.8s, was 1.9s. Looking into it.' },
        { src: 'github', ref: 'PR #921', who: 'Kabir Shah', at: '2026-12-15T14:52', text: 'Draft: run the fraud check after the page loads.' }
      ]
    },
    {
      id: 'wr-9', title: 'Webhook retries drop events after five failures', owner: 'ananya',
      impact: 'customer', due: '2026-12-17T18:00', dueWhat: 'Target',
      blocked: null, lastReply: '2026-12-14T17:20',
      summary: 'Events are lost if a customer\'s server fails five times. This probably caused the failed payouts at Halden Foods. Ananya paused this to work on the duplicate refunds.',
      next: 'Check again tomorrow, once the refund fix is live.',
      signals: [
        { src: 'jira', ref: 'PAY-449', who: 'Ananya Rao', at: '2026-12-14T17:20', text: 'Cause found. Plan is to keep failed events for 7 days.' }
      ]
    },
    {
      id: 'wr-10', private: true, options: [
        { name: 'Approve the leave', draft: 'Hi Arjun, your leave from 24 to 31 December is approved. I will arrange cover for the 29th and 30th. Enjoy the break.' },
        { name: 'Find cover first', draft: 'Hi Arjun, I would like to approve this. I am checking cover for 29 and 30 December and will confirm by Thursday.' }
      ],
      title: 'Arjun\'s leave overlaps with year-end cover', owner: 'priya',
      impact: 'internal', due: '2026-12-17T18:00', dueWhat: 'Reply by',
      needsYou: 'Approve the leave or find cover',
      blocked: null, lastReply: '2026-12-15T12:10',
      summary: 'Arjun asked for 24 to 31 December off. He is the only backend person on call for 29 and 30 December.',
      next: 'Ask Kabir to cover the two days, then approve.',
      draftTo: 'Arjun by email',
      draft: 'Hi Arjun, happy to approve this. I am checking cover for 29 and 30 December and will confirm by Thursday.',
      signals: [
        { src: 'email', ref: 'Leave request', who: 'Arjun Mehta', at: '2026-12-15T12:10', text: 'Requesting 24 to 31 December. I know I am on call for two of those days.' }
      ]
    },
    {
      id: 'wr-11', title: 'Upgrade Node on the payments service', owner: 'arjun',
      impact: 'internal', due: '2026-12-18T18:00', dueWhat: 'Target',
      blocked: null, lastReply: '2026-12-15T11:48',
      summary: 'Routine upgrade. Arjun has it running in the test environment with no problems.',
      next: 'No action needed from you.',
      signals: [
        { src: 'github', ref: 'PR #915', who: 'Arjun Mehta', at: '2026-12-15T11:48', text: 'Test environment upgraded. Watching it overnight.' }
      ]
    },
    {
      id: 'wr-12', doneAs: 'January on-call rota is set', title: 'January on-call rota has no owner', owner: null,
      impact: 'internal', due: '2026-12-18T18:00', dueWhat: 'Target',
      blocked: null, lastReply: '2026-12-15T09:00',
      summary: 'The January rota has not been started. Last month Meera put it together.',
      next: 'Assign it to someone before Friday.',
      signals: [
        { src: 'slack', ref: '#checkout-team', who: 'Reminder bot', at: '2026-12-15T09:00', text: 'The January on-call rota is due on Friday.' }
      ]
    },
    {
      id: 'wr-13', title: 'Fraud rule no longer declines good customers', owner: 'arjun',
      impact: 'customer', due: '2026-12-15T12:00', dueWhat: 'Was due', doneAt: '2026-12-15T11:30',
      blocked: null, lastReply: '2026-12-15T11:30',
      summary: 'The new rule is live. Good customers declined by mistake fell from 3.1% to 0.9% in the first four hours.',
      next: 'Nothing left to do.',
      signals: [
        { src: 'github', ref: 'PR #909', who: 'Arjun Mehta', at: '2026-12-15T07:30', text: 'Merged and deployed.' },
        { src: 'slack', ref: '#checkout-team', who: 'Arjun Mehta', at: '2026-12-15T11:30', text: 'Mistaken declines are at 0.9%, down from 3.1%. Closing this.' }
      ]
    },
    {
      id: 'wr-14', title: 'Split payment API docs are published', owner: 'sara',
      impact: 'normal', due: '2026-12-15T18:00', dueWhat: 'Was due', doneAt: '2026-12-15T13:45',
      blocked: null, lastReply: '2026-12-15T13:45',
      summary: 'The docs are live and two partners have been sent the link.',
      next: 'Nothing left to do.',
      signals: [
        { src: 'jira', ref: 'PAY-466', who: 'Sara Thomas', at: '2026-12-15T13:45', text: 'Published. Sent to two partners.' }
      ]
    }
  ];

  // kind: problem | done | moved
  const events = [
    { at: '2026-12-15T15:05', kind: 'moved', item: 'wr-1', text: 'Ananya opened a fix for the duplicate refunds' },
    { at: '2026-12-15T14:52', kind: 'moved', item: 'wr-8', text: 'Kabir found why checkout is slow and drafted a fix' },
    { at: '2026-12-15T14:30', kind: 'moved', item: 'wr-7', text: 'Meera finished 18 of 24 split payment tests' },
    { at: '2026-12-15T13:45', kind: 'done', item: 'wr-14', text: 'Sara published the split payment docs' },
    { at: '2026-12-15T12:48', kind: 'problem', item: 'wr-1', text: 'Duplicate refunds found, 41 customers affected' },
    { at: '2026-12-15T11:30', kind: 'done', item: 'wr-13', text: 'Arjun shipped the fraud rule fix' }
  ];

  // Written by Claude from the sample data above while the app was being built.
  // Used until the manager changes something or asks for a new one.
  const seedBriefing = {
    headline: 'Two of your five blocked people are waiting on you.',
    points: [
      { text: 'Start with the duplicate refunds. 41 customers were paid twice, and Ananya needs you to choose what to pause before the 16:30 payout run.', ids: ['wr-1'] },
      { text: 'Release 4.12 is one review away from its 18:00 cut-off. Kabir has had it since yesterday because he is fixing the slow checkout page.', ids: ['wr-2', 'wr-8'] },
      { text: 'Halden Foods has waited over a day for a reply, and nobody owns it.', ids: ['wr-3'] },
      { text: 'Mobile testing has been stopped for over a day, and IT Security has not replied to Dev.', ids: ['wr-4'] },
      { text: 'One clear win: the fraud rule fix cut mistaken declines from 3.1% to 0.9%.', ids: ['wr-13'] }
    ]
  };

  // Arrives only in the "New message arrives" demo state, to show a snoozed item coming back early.
  const news = { item: 'wr-2', signal: { src: 'slack', ref: '#checkout-team', who: 'Meera Iyer', at: '2026-12-15T15:41', text: 'I need 90 minutes to test. If #904 is not merged by 16:30, release 4.12 slips to tomorrow.' } };

  return { NOW, DAY_START, news, me, people, sources, items, events, seedBriefing };
});
