/* FTC Manager — static data: rival teams with a history, and the messages they send */
(function (G) {
  'use strict';
  const D = G.Data;

  D.RIVAL_KINDS = {
    poacher: { name: 'The poachers', desc: 'Always after your mentors and your sponsors.', mentor: 0.12, sponsor: 0.2 },
    showman: { name: 'The show-offs', desc: 'Louder than their robot, and their robot is loud.', mentor: 0.03, sponsor: 0.08 },
    classy: { name: 'The class act', desc: 'Beats you, then helps you load the trailer. Somehow that is worse.', mentor: 0.03, sponsor: 0.08 },
  };
  /* Heat runs 0-100: every match against each other adds to it, summers cool it down.
     From grudge up, a win or a loss against them is worth more. */
  D.RIVALRY = { start: 25, grudge: 55, qual: 4, playoff: 9, final: 15, cool: 0.7, together: -20,
    win: { morale: 2, rep: 0.2 }, grudgeWin: { morale: 4, rep: 0.8 }, loss: 2, grudgeLoss: 4 };
  D.heatWord = (h) => (h >= 80 ? 'Bitter' : h >= D.RIVALRY.grudge ? 'Heated' : h >= 30 ? 'Simmering' : 'Friendly');

  /* ---- Knowing a partner (0-3): drive team rating per level for you and for them, how much
     likelier they are to invite you, and what the scouts add for it when ranking picks. ---- */
  D.BOND = { player: 2, partner: 3, invite: 0.08, score: 2 };

  /* {rival} is their number and name, {coach} their coach. fx.heat changes the rivalry. */
  const o = (label, fx, risk) => ({ label, fx: fx || {}, risk });
  D.INBOX.push(
    { id: 'rv_poach', when: 'any', need: 'rivalPoach', from: 'Team {rival}', title: 'An offer for {mentor}', body: '{coach} of {rival} has been buying {mentor} a lot of coffee, and now there is an offer on the table: mentor for them instead.',
      options: [o('Cover more of {mentor}\'s expenses', { money: -250, morale: 1 }),
        o('Have the students write to {mentor}', { hours: -3 }, { p: 0.65, win: { fx: { morale: 4, heat: 6 }, text: '{mentor} read every letter twice and is going nowhere.' }, lose: { fx: { loseMentor: true, morale: -4, heat: 15 }, text: '{mentor} was touched, but took the offer anyway.' } }),
        o('Wish them well', { loseMentor: true, rep: 1, heat: 5 })] },
    { id: 'rv_trash', when: 'season', need: 'rival', from: 'Team {rival}', title: 'They made a video', body: '{rival} posted a robot reveal. Eleven seconds of it is a cardboard box with your team number on it falling down some stairs.',
      options: [o('Make a better video', { hours: -5 }, { p: 0.6, win: { fx: { morale: 6, rep: 1, heat: 12 }, text: 'Yours has a dog in it. It is not close.' }, lose: { fx: { morale: -2, heat: 12 }, text: 'Yours is four minutes long and has a fog machine. It was a mistake.' } }),
        o('Leave a nice comment', { rep: 1, heat: -5 }), o('Print the box and hang it over the workbench', { morale: 4, heat: 8 })] },
    { id: 'rv_parts', when: 'season', need: 'rival', from: '{coach}, team {rival}', title: 'A favour', body: '{rival} burned out two motors three days before their next event, and nobody has any in stock. {coach} hates having to ask you.',
      options: [o('Drive two over tonight', { parts: { motor: -2 }, rep: 2, outreach: 5, heat: -15 }), o('Sell them two at a fair price', { parts: { motor: -2 }, money: 110, heat: -4 }), o('Sorry, we need ours', { heat: 10, rep: -1 })] },
    { id: 'rv_scrim', when: 'season', need: 'rival', from: '{coach}, team {rival}', title: 'Scrimmage?', body: '{rival} has a half field and a free Saturday, and wants to find out who is faster before it counts.',
      options: [o('Bring the robot', { hours: -6, practice: 7, rel: -1, heat: 5 }), o('Bring the robot and take notes', { hours: -9, practice: 6, scoutRival: 6 }), o('Tell them they can wait', { morale: 1, heat: 4 })] },
    { id: 'rv_rumour', when: 'season', need: 'rival', from: 'Your scouts', title: 'A rumour', body: 'Word is going around that your robot is over the size limit. It started, as far as anyone can tell, at a table where {rival} was sitting.',
      options: [o('Get measured early, in public', { hours: -3, rep: 1.5 }), o('Ask {coach} about it directly', {}, { p: 0.6, win: { fx: { heat: -10, rep: 1 }, text: 'It was a joke that got away from them. {coach} apologised to the whole team.' }, lose: { fx: { heat: 14 }, text: '{coach} said nothing at all, which said plenty.' } }), o('Start a better rumour', { morale: 3, rep: -2, heat: 14 })] },
  );
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
