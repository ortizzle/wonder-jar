// Tonight's wonder question, the same one in the Wonder Jar and in Stitch's "close your day" (Dec 31, 2026).
// The Wonder Jar repo owns this file. Stitch carries an unchanged copy: edit it here, then copy it there.
// Add new questions at the end of QUESTIONS. Never reword an old one: entries keep the exact words, and "last time" matches on them.
(function (root) {
  const QUESTIONS = [
    'What made you laugh hardest today? Tell the whole story — who was there, and what happened right before?',
    'Who was kind to you today? What exactly did they do, and how did it change how you felt?',
    'What was the best thing you tasted today? Describe it like a food critic who absolutely loved it.',
    'What did you notice today that most people would walk right past? Why did it catch your eye?',
    'What are you looking forward to tomorrow? What will make it great — and which part depends on you?',
    'Who did you help today? What did you do, and how do you think it made them feel?',
    'What did your body do well today — running, drawing, singing? When did you first learn how?',
    'What made you feel safe or cozy today? Who or what makes that feeling happen?',
    'What song, sound, or voice made today better? Where were you when you heard it?',
    'What do you love about our family that other people might not know about us?',
    'What was hard today, and what got you through it? What would you tell a friend facing the same thing?',
    'If today was a movie, which moment was the highlight? Set the scene like a director.',
    'What did you create or figure out today? What was the trickiest part?',
    'What smell brought back a memory today? What was the memory?',
    'Which of your things would you rescue first? What is the story behind it?',
    'Who made you smile today without even trying? What is it about them that does that?',
    'What did you learn today that you did not know when you woke up? Who or what taught you?',
    'What was the bravest thing you did today, even a small one? What were you nervous about?',
    'What game, book, or show made today better? What happened in it that stuck with you?',
    'What did someone in our family do this week that you are grateful for? Have you told them yet?',
    'When did you feel proud of yourself today? What did it take to get there?',
    'What place made you happy today? Describe it so well someone could paint it.',
    'What tiny everyday thing would you miss if it vanished tomorrow — and why that one?',
    'What did you share or give today? What made you decide to do it?',
    'Who deserves more thanks than they usually get? What do they quietly do for people?',
    'What made your heart feel full today? Where were you, and who was with you?',
    // Dec 31, 2026: 30 more, picked by Chris
    'What was the prettiest thing you saw today?',
    'What was the sky like today, and what were you doing under it?',
    'What did one of the dogs do today that you’d want to remember?',
    'What was the quietest moment of your day?',
    'What did your hands do today that you liked?',
    'What color showed up the most today? Where?',
    'Who did you enjoy sitting next to today?',
    'What did you and your sister do today that was fun or funny?',
    'Who seemed like they needed a friend today?',
    'What’s something a grown-up did for you that they didn’t have to?',
    'Who would you like to know better, and why?',
    'What did someone teach you without knowing it?',
    'What mistake today taught you something?',
    'What was easier today than it used to be?',
    'When did you change your mind today?',
    'What did you keep trying at, even when you wanted to stop?',
    'What did you say no to, and were you glad?',
    'What would you do differently if you got today again?',
    'What was today’s weather inside you: sunny, stormy, foggy?',
    'What worried you today that turned out okay?',
    'What helped you calm down or feel better today?',
    'When did time fly today?',
    'What are you ready to let go of from today?',
    'If you could put one minute of today in a bottle, which one?',
    'What would today’s chapter be called in a book about you?',
    'If one of the dogs told the story of your day, what would they say?',
    'What would you tell yourself this morning, now that you know how today went?',
    'If you could give today’s best moment to someone, who would get it?',
    'What’s something you have now that you once wished for?',
    'What’s a family tradition you hope we always keep?',
  ];
  const KIDS_ONLY = ['What did you and your sister do today that was fun or funny?', 'What’s something a grown-up did for you that they didn’t have to?'];
  const START = Date.UTC(2026, 11, 31), OFFSET = { sedona: 13, river: 43, mom: 28, dad: 0 };   // each person is at a different place in the list; the girls' starts keep clear of what they were asked in late December
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  function listFor(who) { return who === 'mom' || who === 'dad' ? QUESTIONS.filter(q => !KIDS_ONLY.includes(q)) : QUESTIONS; }
  // Mom's or Dad's own question for one night: { type: 'question', text, date, who: a person | 'girls' | 'all', by }.
  // One just for her beats one for both girls, which beats one for everyone; then the newest. The rotation carries on the next night.
  const isFor = (r, who) => r.who === who || r.who === 'all' || (r.who === 'girls' && (who === 'sedona' || who === 'river'));
  // `yearly: true` asks again on the same date every year after `date` (Feb 29 falls on the 28th in other years), and a year in its words
  // moves along: "What do you want to remember from 2026?" becomes 2027 a year later. One written for a single night beats a yearly one.
  const inYear = (r, y) => { const md = r.date.slice(5); return y + '-' + (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? '02-28' : md); };
  const asksOn = (r, date) => r.date === date || (!!r.yearly && date > r.date && inYear(r, +date.slice(0, 4)) === date);
  const textOn = (r, date) => { const y0 = +r.date.slice(0, 4), n = +date.slice(0, 4) - y0; return r.yearly && n ? r.text.replace(/\b20\d\d\b/g, y => (Math.abs(y - y0) <= 1 ? String(+y + n) : y)) : r.text; };
  function nextNight(r, from) { if (!r.yearly || r.date >= from) return r.date; const y = +from.slice(0, 4), d = inYear(r, y); return d >= from ? d : inYear(r, y + 1); }
  function lastNight(r, upto) { if (r.date > upto) return ''; if (!r.yearly) return r.date; const y = +upto.slice(0, 4), d = inYear(r, y), e = d <= upto ? d : inYear(r, y - 1); return e < r.date ? r.date : e; }
  function family(who, date, records) {
    const rank = r => (r.who === who ? 4 : r.who === 'girls' ? 2 : 0) + (r.yearly ? 0 : 1);
    const r = Object.values(records || {}).filter(r => r && r.type === 'question' && !r.deleted && r.text && r.date && asksOn(r, date) && isFor(r, who))
      .sort((a, b) => rank(b) - rank(a) || (b.updatedAt || 0) - (a.updatedAt || 0) || (a.id < b.id ? -1 : 1))[0];
    return r ? Object.assign({}, r, { text: textOn(r, date) }) : null;
  }
  // Walks the whole list before any question returns. The stride mixes old and new and keeps look-alikes (two about the dogs, two about learning) at least 6 nights apart; each lap starts one place later, so a question
  // also comes back on a different weekday. Only the date and the person decide it, so every phone and both apps agree.
  // `records` (optional) are the Jar's records: a question Mom or Dad wrote for this night goes first.
  function tonight(who, date, records) {
    const own = family(who, date, records); if (own) return own.text;
    const list = listFor(who), len = list.length; let stride = 15; while (gcd(stride, len) > 1) stride++;
    const [y, m, d] = date.split('-').map(Number), n = Math.round((Date.UTC(y, m - 1, d) - START) / 864e5) + (OFFSET[who] || 0) + len * 56;   // + 56 laps: never negative
    return list[((n + Math.floor(n / len)) % len) * stride % len];
  }
  root.WonderQ = { QUESTIONS, listFor, tonight, family, isFor, textOn, nextNight, lastNight };
})(typeof window !== 'undefined' ? window : globalThis);
