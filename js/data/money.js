/* FTC Manager — static data: what a program that has made it spends its money on */
(function (G) {
  'use strict';
  const D = G.Data;

  /* ---- Equipment upkeep, a share of its price billed every summer. ---- */
  D.UPKEEP = 0.1;

  /* ---- Where the team works. Level 0 is whatever room it started in. hours is per week
     (three times that in an offseason month); work speeds up everything the team does. ---- */
  D.HOMES = [
    { name: 'Borrowed room', cost: 0, running: 0, hours: 0, work: 0, slots: 0, outreach: 0, desc: 'Wherever the school has space this term.' },
    { name: 'Rented unit', cost: 7500, running: 1200, hours: 6, work: 0.04, slots: 0, outreach: 0, desc: 'Your own door, your own key. Nobody tidies away the robot.' },
    { name: 'Robotics lab', cost: 20000, running: 2500, hours: 12, work: 0.08, slots: 1, outreach: 0, desc: 'A permanent field, a machine room and a wall of labelled drawers.' },
    { name: 'Community robotics center', cost: 45000, running: 5000, hours: 18, work: 0.12, slots: 2, outreach: 1, desc: 'Open to every team in town. Yours has the best seats.' },
  ];

  /* ---- Giving back. ---- */
  D.SCHOLARSHIP = { cost: 1000, morale: 2, outreach: 2, rep: 0.5 };
  D.ROOKIE_GRANT = { cost: 1000, max: 3, outreach: 5, rep: 0.5, rating: 8 };

  /* ---- Hosting an invitational in the offseason: a big day out that rarely pays for itself. ---- */
  D.HOST = { cost: 4000, hours: 40, minTier: 1, back: [1200, 3600], outreach: 12, rep: 2, morale: 4, practice: 6 };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
