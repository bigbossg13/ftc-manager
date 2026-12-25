/* FTC Manager — static data: practice day and the judges' questions */
(function (G) {
  'use strict';
  const D = G.Data;

  /* ---- Practice day: blocks of time before the first match. Doing the same thing again
     helps less each time (× fade). Effects last for the event. ---- */
  D.PRACTICE_BLOCKS = { qual: 3, league: 3, regional: 4, worlds: 5, offseason: 2, meet: 0 };
  D.PRACTICE_FADE = 0.6;
  D.PRACTICE = [
    { id: 'driver', name: 'Practice matches', fx: { driver: 4 }, risk: 0.12, desc: 'Drive team rating for this event. A small chance something breaks.' },
    { id: 'auto', name: 'Tune autonomous', fx: { auto: 5 }, desc: 'Autonomous for this event: this venue\'s tiles, this venue\'s lighting.' },
    { id: 'rel', name: 'Pit repairs', fx: { rel: 5 }, desc: 'Reliability for this event. If you failed inspection, each block also saves you one missed match.' },
    { id: 'scout', name: 'Walk the pits', fx: { scout: 10 }, desc: 'Scouting accuracy for this event.' },
    { id: 'talk', name: 'Rehearse the interview', fx: { talk: 7 }, desc: 'Interview score.', judged: true },
  ];

  /* ---- Judging. The interview scores 0-100; par is what the judges expect (a lot more at
     Worlds), and each point either side is worth × weight in every judged award. Skipping it
     costs a little. answers: points for a safe, a true and an untrue answer. ---- */
  D.JUDGING = { questions: 3, presenters: 2, par: 68, parWorlds: 84, weight: 0.3, skipped: -6, base: 18, skill: 0.35, answers: 4, talker: 5, nervous: 6, pts: { safe: 5, strong: 10, weak: 0 } };

  /* Answers name something the program has to have done (see CLAIMS in career/judging.js):
     true answers land, untrue ones fall apart at the follow-up. No claim = a safe answer. */
  const q = (id, text, answers) => ({ id, text, answers: answers.map(([t, claim]) => ({ text: t, claim: claim || null })) });
  D.JUDGE_QS = [
    q('proud', 'What are you proudest of this season?', [['The younger teams we coach', 'fll'], ['How far our driving has come', 'practice'], ['Just being here together']]),
    q('wrong', 'Tell us about something that went wrong.', [['A build that ran late, and what we changed', 'setback'], ['Nothing major. It went to plan', 'smooth'], ['There is always something with a robot']]),
    q('community', 'How does your team reach people outside your school?', [['Dozens of demos and workshops this year', 'outreach'], ['We post everything we build in public', 'open'], ['We try to say yes when people ask']]),
    q('portfolio', 'Walk us through your engineering portfolio.', [['Start with the data: every test is in here', 'portfolio'], ['The best page is the design we threw away', 'thorough'], ['It covers the robot from start to finish']]),
    q('sustain', 'What happens to this team when you graduate?', [['Our alumni keep coming back', 'alumni'], ['The B team is already training the next group', 'bteam'], ['The younger students are ready to step up']]),
    q('mentors', 'What do your mentors do?', [['They ask questions. We have learned a lot from them', 'mentors'], ['Nothing. We do it all ourselves', 'nomentors'], ['They help where they can']]),
    q('money', 'How do you pay for all this?', [['Local sponsors who renew because we show up', 'sponsors'], ['We raise enough to give some of it away', 'gives'], ['Fundraisers, mostly']]),
    q('software', 'What is the cleverest thing in your code?', [['It knows where it is on the field and corrects itself', 'auto'], ['We share a library we wrote over the summer', 'codelib'], ['It is simple, and simple works']]),
    q('design', 'Why does the robot look like that?', [['We built up from a strong drivetrain', 'drive'], ['It is built to survive a long day', 'reliable'], ['It suits the game']]),
    q('gp', 'Tell us about a time you helped another team.', [['We keep a struggling team in our region going', 'backed'], ['We handed over our scouting data to a partner', 'scouted'], ['We lend tools at every event']]),
    q('learn', 'What did you learn this year that you did not know before?', [['A whole set of new skills. Here is the list', 'skills'], ['How to lose to a rival and come back', 'rival'], ['How to work together']]),
    q('next', 'If you had another month, what would you do?', [['Finish the subsystem that is behind', 'uneven'], ['Nothing. This robot is done', 'maxed'], ['More driving practice']]),
  ];
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
