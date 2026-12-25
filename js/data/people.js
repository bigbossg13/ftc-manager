/* FTC Manager — static data about people: student traits, dreams and friendships */
(function (G) {
  'use strict';
  const D = G.Data;

  /* ---- Student traits. Most students have one, some have two.
     drive: added to the drive team rating while driving or operating (half for operators).
     playoffs: the same, in the playoffs only. eff: work of that skill goes further, per student. ---- */
  const t = (id, name, desc, fx) => Object.assign({ id, name, desc }, fx);
  D.TRAITS = [
    t('clutch', 'Clutch', 'Drives best when it counts: +8 drive team rating in the playoffs.', { playoffs: 8 }),
    t('cool', 'Cool head', 'Never rattled: +4 drive team rating behind the controls.', { drive: 4 }),
    t('hothead', 'Hothead', 'Fast and fierce: +7 drive team rating behind the controls, but 60% more fouls.', { drive: 7, fouls: 0.6 }),
    t('nervous', 'Stage fright', 'Freezes in front of a crowd: −6 behind the controls. Loves the pit: +3 reliability at events when not driving.', { drive: -6, pit: 3 }),
    t('leader', 'Natural leader', 'Keeps everyone going: +1 morale every turn.', { morale: 1 }),
    t('clown', 'Team clown', 'Nobody stays sad for long: bad events cost half the morale.', {}),
    t('perfectionist', 'Perfectionist', 'Checks everything twice: build setbacks are 15% rarer.', { slip: 0.15 }),
    t('builder', 'Shop rat', 'Lives in the workshop: mechanical work goes 4% further.', { eff: ['mech', 0.04] }),
    t('coder', 'Night coder', 'Commits at 2 a.m.: software work goes 4% further.', { eff: ['soft', 0.04] }),
    t('quick', 'Quick learner', 'Picks everything up twice as fast.', {}),
    t('teacher', 'Born teacher', 'Teaches a teammate something every turn.', {}),
    t('talker', 'Smooth talker', 'Sponsor pitches are 6 points likelier to work, and judges love them.', { pitch: 0.06, interview: 10 }),
    t('stats', 'Stats nerd', 'Lives in the spreadsheet: +6 scouting accuracy when not on the drive team.', { scout: 6 }),
  ];
  D.trait = (id) => D.TRAITS.find((x) => x.id === id);

  /* ---- What each student hopes for before they graduate. Making it come true lifts the
     whole team; seniors who leave without it leave a little hole behind. ---- */
  D.DREAMS = [
    { id: 'drive', text: 'Drive the robot at an event' },
    { id: 'win', text: 'Win an event' },
    { id: 'worlds', text: 'Go to the World Championship' },
    { id: 'award', text: 'Hear the team\'s name called for a judged award' },
    { id: 'skill', text: 'Get really good at {skill}' },
    { id: 'college', text: 'Earn a scholarship for college' },
  ];
  D.DREAM = { morale: 3, skill: 5, unmet: 1, unmetMax: 4, skillGain: 25 };
  D.FRIENDS = { drive: 3, max: 6, chance: 0.6 };
  /* ---- Inbox decisions about the students themselves. ---- */
  D.INBOX.push(
    { id: 'fallout', when: 'any', need: 'friends', from: 'Team captain', title: 'A falling-out', body: '{friendA} and {friendB} are not speaking after an argument about the robot. The whole room has gone quiet.',
      options: [{ label: 'Sit them down together', fx: { hours: -4, morale: 2 } },
        { label: 'Let them sort it out', fx: {}, risk: { p: 0.55, win: { fx: { morale: 3 }, text: '{friendA} and {friendB} made up over pizza.' }, lose: { fx: { morale: -4, split: true }, text: 'They did not. {friendA} and {friendB} are no longer friends.' } } }] },
    { id: 'tryout', when: 'any', need: 'benched', from: '{student}', title: 'A shot at driving', body: '{student} has been watching every practice and asks for a real tryout on the drive team.',
      options: [{ label: 'Hold open tryouts', fx: { hours: -6, practice: 4, morale: 3 } }, { label: 'Give them a lesson after the meeting', fx: { hours: -2, skillUp: 4 }, skill: 'drive' }, { label: 'Not this season', fx: { morale: -3 } }] },
    { id: 'showcase', when: 'any', need: 'many', from: 'Students', title: 'Senior night', body: 'The younger students want to throw a surprise night for the team\'s seniors, with old videos and very bad cake.',
      options: [{ label: 'Go all in', fx: { hours: -5, money: -60, morale: 7 } }, { label: 'Keep it small', fx: { hours: -2, morale: 3 } }, { label: 'After the season', fx: { morale: -1 } }] },
  );
  D.SKILL_NAMES = { mech: 'building', soft: 'programming', drive: 'driving', biz: 'business and outreach' };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
