/* FTC Manager — static data: season games, robot concepts, facilities, names */
(function (G) {
  'use strict';
  const D = (G.Data = {});

  /* The year: monthly turns through the offseason, then weekly turns from kickoff. */
  D.MONTHS = ['May', 'June', 'July', 'August'];
  D.VENDOR_MONTH = 2; // vendors launch new products in July
  D.WEEKS = { q1: 8, q2: 12, regional: 16, worlds: 20, meets: [6, 8, 10], league: 12 };
  D.MATCH = { auto: 30, total: 150, endgame: 120, penalty: 10, major: 30 };

  /* ---- Season games (all fictional). Layout coordinates are for the red
     alliance on a unit field; blue is rotated 180 degrees. ---- */

  /* ---- Real FTC seasons, simplified to fit the match engine: one low and
     one high scoring location, an optional repeating bonus, three endgame
     tiers. Field positions are schematic, not to scale. ---- */
  D.REAL = [
    {
      id: 'powerplay', real: true, year: 2022, name: 'POWERPLAY', element: 'cone', elements: 'cones', color: '#f2c230',
      tagline: 'Stack cones on spring-loaded junctions and connect your terminals with a circuit.',
      keys: ['High junctions need a tall, steady lift', 'Reading the signal sleeve in autonomous is worth 20', 'Owning junctions adds up over a match'],
      scorer: ['Claw Arm', 'Linear Slides', 'Slides + Turret'],
      // Cones placed in autonomous score again at the end of the match if they stay put.
      low: { name: 'Low Junction', pts: 3, auto: 6 }, high: { name: 'High Junction', pts: 5, auto: 10, req: 36 },
      autoMult: 1, autoLeave: 2, autoBonus: { name: 'Parks in the signal zone (team sleeve)', pts: 20, req: 30 },
      set: { size: 3, bonus: 3, name: 'junction (owned)' },
      end: [{ name: 'Park in the terminal', pts: 2, req: 0 }, { name: 'Cap a junction with the beacon', pts: 10, req: 30 }, { name: 'Beacon cap + completed circuit', pts: 30, req: 58 }],
      collectTime: 0.9, scoreTime: 1.15,
      // Laid out from the official flat field: the 5 x 5 junction grid, substations on
      // the side walls, cone stacks on the top and bottom walls, terminals in the
      // corners, alliances mirrored left-to-right.
      layout: { mirror: 'x', start: [[0.94, 0.3], [0.94, 0.7]], collect: [[0.93, 0.5], [0.583, 0.06], [0.583, 0.94]],
        low: [0.89, 0.39], high: [0.74, 0.5], end: [0.93, 0.93], aim: { low: [0.833, 0.333], high: [0.667, 0.5] },
        deco: [
          { c: 'red', p: [[0, 0.165], [0.165, 0]] }, { c: 'red', p: [[1, 0.835], [0.835, 1]] }, { c: 'blue', p: [[1, 0.165], [0.835, 0]] },
          { c: 'blue', p: [[0, 0.835], [0.165, 1]] }, { c: 'blue', p: [[0, 0.415], [0.08, 0.5], [0, 0.585]] }, { c: 'red', p: [[1, 0.415], [0.92, 0.5], [1, 0.585]] },
          { c: 'blue', p: [[0.417, 0], [0.417, 0.165]] }, { c: 'blue', p: [[0.417, 1], [0.417, 0.835]] }, { c: 'red', p: [[0.583, 0], [0.583, 0.165]] },
          { c: 'red', p: [[0.583, 1], [0.583, 0.835]] }, { c: 'grey', fill: 0.9, p: [[0.147, 0.147], [0.187, 0.147], [0.187, 0.187], [0.147, 0.187]] }, { c: 'yellow', fill: 0.9, p: [[0.156, 0.322], [0.178, 0.322], [0.178, 0.344], [0.156, 0.344]] },
          { c: 'grey', fill: 0.9, p: [[0.147, 0.48], [0.187, 0.48], [0.187, 0.52], [0.147, 0.52]] }, { c: 'yellow', fill: 0.9, p: [[0.156, 0.656], [0.178, 0.656], [0.178, 0.678], [0.156, 0.678]] }, { c: 'grey', fill: 0.9, p: [[0.147, 0.813], [0.187, 0.813], [0.187, 0.853], [0.147, 0.853]] },
          { c: 'yellow', fill: 0.9, p: [[0.322, 0.156], [0.344, 0.156], [0.344, 0.178], [0.322, 0.178]] }, { c: 'yellow', fill: 0.9, p: [[0.322, 0.322], [0.344, 0.322], [0.344, 0.344], [0.322, 0.344]] }, { c: 'yellow', fill: 0.9, p: [[0.322, 0.489], [0.344, 0.489], [0.344, 0.511], [0.322, 0.511]] },
          { c: 'yellow', fill: 0.9, p: [[0.322, 0.656], [0.344, 0.656], [0.344, 0.678], [0.322, 0.678]] }, { c: 'yellow', fill: 0.9, p: [[0.322, 0.822], [0.344, 0.822], [0.344, 0.844], [0.322, 0.844]] }, { c: 'grey', fill: 0.9, p: [[0.48, 0.147], [0.52, 0.147], [0.52, 0.187], [0.48, 0.187]] },
          { c: 'yellow', fill: 0.9, p: [[0.489, 0.322], [0.511, 0.322], [0.511, 0.344], [0.489, 0.344]] }, { c: 'grey', fill: 0.9, p: [[0.48, 0.48], [0.52, 0.48], [0.52, 0.52], [0.48, 0.52]] }, { c: 'yellow', fill: 0.9, p: [[0.489, 0.656], [0.511, 0.656], [0.511, 0.678], [0.489, 0.678]] },
          { c: 'grey', fill: 0.9, p: [[0.48, 0.813], [0.52, 0.813], [0.52, 0.853], [0.48, 0.853]] }, { c: 'yellow', fill: 0.9, p: [[0.656, 0.156], [0.678, 0.156], [0.678, 0.178], [0.656, 0.178]] }, { c: 'yellow', fill: 0.9, p: [[0.656, 0.322], [0.678, 0.322], [0.678, 0.344], [0.656, 0.344]] },
          { c: 'yellow', fill: 0.9, p: [[0.656, 0.489], [0.678, 0.489], [0.678, 0.511], [0.656, 0.511]] }, { c: 'yellow', fill: 0.9, p: [[0.656, 0.656], [0.678, 0.656], [0.678, 0.678], [0.656, 0.678]] }, { c: 'yellow', fill: 0.9, p: [[0.656, 0.822], [0.678, 0.822], [0.678, 0.844], [0.656, 0.844]] },
          { c: 'grey', fill: 0.9, p: [[0.813, 0.147], [0.853, 0.147], [0.853, 0.187], [0.813, 0.187]] }, { c: 'yellow', fill: 0.9, p: [[0.822, 0.322], [0.844, 0.322], [0.844, 0.344], [0.822, 0.344]] }, { c: 'grey', fill: 0.9, p: [[0.813, 0.48], [0.853, 0.48], [0.853, 0.52], [0.813, 0.52]] },
          { c: 'yellow', fill: 0.9, p: [[0.822, 0.656], [0.844, 0.656], [0.844, 0.678], [0.822, 0.678]] }, { c: 'grey', fill: 0.9, p: [[0.813, 0.813], [0.853, 0.813], [0.853, 0.853], [0.813, 0.853]] },
        ] },
    },
    {
      id: 'centerstage', real: true, year: 2023, name: 'CENTERSTAGE', element: 'pixel', elements: 'pixels', color: '#e9e9ee',
      tagline: 'Build mosaics on the backdrop, hang from the rigging and launch a drone.',
      keys: ['Pixels are a full field away: speed matters', 'Team prop detection is worth 40 in autonomous', 'Suspend and drone together are worth 50'],
      scorer: ['Drop Bucket', 'Linear Slides', 'Slides + Pixel Aligner'],
      // Pixels placed in autonomous score again at the end of the match.
      low: { name: 'Backstage', pts: 1, auto: 4 }, high: { name: 'Backdrop', pts: 3, auto: 8, req: 30 },
      autoMult: 1, autoLeave: 5, autoBonus: { name: 'Purple and yellow pixels placed by team prop', pts: 40, req: 40 },
      set: { size: 5, bonus: 10, name: 'mosaic or set line' },
      end: [{ name: 'Park backstage', pts: 5, req: 0 }, { name: 'Suspend from the rigging', pts: 20, req: 35 }, { name: 'Suspend and land the drone', pts: 50, req: 62 }],
      collectTime: 0.95, scoreTime: 1.05,
      // Laid out from the official flat field: backdrops on the top wall, trusses
      // across the middle, wings in the bottom corners, alliances mirrored left-to-right.
      layout: { mirror: 'x', start: [[0.92, 0.3], [0.92, 0.75]], collect: [[0.08, 0.92], [0.66, 0.92], [0.42, 0.92]],
        low: [0.91, 0.11], high: [0.75, 0.14], end: [0.75, 0.6], aim: { low: [0.92, 0.07], high: [0.75, 0.045] },
        deco: [
          { c: 'grey', fill: 0.8, p: [[0.165, 0], [0.335, 0], [0.335, 0.085], [0.165, 0.085]] }, { c: 'grey', fill: 0.8, p: [[0.665, 0], [0.835, 0], [0.835, 0.085], [0.665, 0.085]] }, { c: 'blue', p: [[0, 0.16], [0.41, 0.16], [0.5, 0]] },
          { c: 'red', p: [[1, 0.16], [0.59, 0.16], [0.5, 0]] }, { c: 'red', p: [[0, 0.835], [0.165, 1]] }, { c: 'blue', p: [[1, 0.835], [0.835, 1]] },
          { c: 'blue', p: [[0.25, 0.338], [0.333, 0.338]] }, { c: 'red', p: [[0.75, 0.338], [0.667, 0.338]] }, { c: 'blue', p: [[0.329, 0.375], [0.329, 0.458]] },
          { c: 'red', p: [[0.671, 0.375], [0.671, 0.458]] }, { c: 'blue', p: [[0.25, 0.496], [0.333, 0.496]] }, { c: 'red', p: [[0.75, 0.496], [0.667, 0.496]] },
          { c: 'blue', p: [[0.25, 0.672], [0.333, 0.672]] }, { c: 'red', p: [[0.75, 0.672], [0.667, 0.672]] }, { c: 'blue', p: [[0.329, 0.709], [0.329, 0.792]] },
          { c: 'red', p: [[0.671, 0.709], [0.671, 0.792]] }, { c: 'blue', p: [[0.25, 0.83], [0.333, 0.83]] }, { c: 'red', p: [[0.75, 0.83], [0.667, 0.83]] },
          { c: 'blue', p: [[0.17, 0.575], [0.33, 0.575]] }, { c: 'red', p: [[0.83, 0.575], [0.67, 0.575]] }, { c: 'blue', p: [[0, 0.593], [0.165, 0.593]] },
          { c: 'red', p: [[1, 0.593], [0.835, 0.593]] }, { c: 'yellow', p: [[0.32, 0.52], [0.68, 0.52]] }, { c: 'yellow', p: [[0.335, 0.575], [0.665, 0.575]] },
          { c: 'yellow', p: [[0.382, 0.52], [0.382, 0.575]] }, { c: 'yellow', p: [[0.5, 0.52], [0.5, 0.575]] }, { c: 'yellow', p: [[0.618, 0.52], [0.618, 0.575]] },
          { c: 'yellow', p: [[0, 0.524], [0.165, 0.524]] }, { c: 'yellow', p: [[0.835, 0.524], [1, 0.524]] }, { c: 'yellow', p: [[0.17, 0.633], [0.33, 0.633]] },
          { c: 'yellow', p: [[0.67, 0.633], [0.83, 0.633]] },
        ] },
    },
    {
      id: 'intothedeep', real: true, year: 2024, name: 'INTO THE DEEP', element: 'sample', elements: 'samples', color: '#f0c33d',
      tagline: 'Pull samples out of the submersible, fill the baskets and ascend.',
      keys: ['Digging in the submersible is slow: invest in the intake', 'Autonomous scores count double', 'A level 3 ascent is worth 30'],
      scorer: ['Claw Arm', 'Linear Slides', 'Slides + Pivot Arm'],
      low: { name: 'Low Basket', pts: 4, auto: 8 }, high: { name: 'High Basket', pts: 8, auto: 16, req: 38 },
      autoMult: 2, autoLeave: 3, set: null,
      end: [{ name: 'Level 1 ascent', pts: 3, req: 0 }, { name: 'Level 2 ascent', pts: 15, req: 40 }, { name: 'Level 3 ascent', pts: 30, req: 68 }],
      collectTime: 1.3, scoreTime: 1.05,
      // Laid out from the official flat field: submersible in the centre, baskets in
      // opposite corners, observation zones in the other two, red along the bottom wall.
      layout: { start: [[0.3, 0.92], [0.62, 0.92]], collect: [[0.5, 0.73], [0.1, 0.74], [0.9, 0.74]],
        low: [0.16, 0.84], high: [0.1, 0.9], end: [0.3, 0.5], aim: { low: [0.125, 0.875], high: [0.045, 0.955] },
        deco: [
          { c: 'white', close: true, p: [[0.4, 0.335], [0.6, 0.335], [0.6, 0.665], [0.4, 0.665]] },
          { c: 'blue', p: [[0.4, 0.335], [0.6, 0.335]] }, { c: 'red', p: [[0.4, 0.665], [0.6, 0.665]] },
          { c: 'white', p: [[0.333, 0.335], [0.26, 0.5], [0.333, 0.665]] }, { c: 'white', p: [[0.667, 0.335], [0.74, 0.5], [0.667, 0.665]] },
          { c: 'red', p: [[0, 0.835], [0.165, 1]] }, { c: 'blue', p: [[1, 0.165], [0.835, 0]] },
          { c: 'red', p: [[0.75, 1], [0.835, 0.91], [1, 0.91]] }, { c: 'blue', p: [[0.25, 0], [0.165, 0.09], [0, 0.09]] },
          { c: 'blue', fill: 0.9, p: [[0.006, 0.302], [0.022, 0.302], [0.022, 0.332], [0.006, 0.332]] }, { c: 'blue', fill: 0.9, p: [[0.079, 0.302], [0.095, 0.302], [0.095, 0.332], [0.079, 0.332]] }, { c: 'blue', fill: 0.9, p: [[0.152, 0.302], [0.168, 0.302], [0.168, 0.332], [0.152, 0.332]] },
          { c: 'yellow', fill: 0.9, p: [[0.006, 0.667], [0.022, 0.667], [0.022, 0.697], [0.006, 0.697]] }, { c: 'yellow', fill: 0.9, p: [[0.079, 0.667], [0.095, 0.667], [0.095, 0.697], [0.079, 0.697]] }, { c: 'yellow', fill: 0.9, p: [[0.152, 0.667], [0.168, 0.667], [0.168, 0.697], [0.152, 0.697]] },
          { c: 'yellow', fill: 0.9, p: [[0.834, 0.302], [0.85, 0.302], [0.85, 0.332], [0.834, 0.332]] }, { c: 'yellow', fill: 0.9, p: [[0.906, 0.302], [0.922, 0.302], [0.922, 0.332], [0.906, 0.332]] }, { c: 'yellow', fill: 0.9, p: [[0.978, 0.302], [0.994, 0.302], [0.994, 0.332], [0.978, 0.332]] },
          { c: 'red', fill: 0.9, p: [[0.834, 0.667], [0.85, 0.667], [0.85, 0.697], [0.834, 0.697]] }, { c: 'red', fill: 0.9, p: [[0.906, 0.667], [0.922, 0.667], [0.922, 0.697], [0.906, 0.697]] }, { c: 'red', fill: 0.9, p: [[0.978, 0.667], [0.994, 0.667], [0.994, 0.697], [0.978, 0.697]] },
        ] },
    },
    {
      id: 'decode', real: true, year: 2025, name: 'DECODE', element: 'artifact', elements: 'artifacts', color: '#a05cf0',
      tagline: 'Launch artifacts into the goal, build the motif pattern and return to base.',
      keys: ['Fast shooting cycles: intake and launcher both matter', 'Classified artifacts are worth three times overflow', 'Both robots in base at the end pays a bonus'],
      scorer: ['Fixed Flywheel', 'Adjustable-Hood Shooter', 'Turreted Shooter'],
      low: { name: 'Overflow', pts: 1, auto: 1 }, high: { name: 'Goal (classified)', pts: 3, auto: 3, req: 28 },
      autoMult: 1, autoLeave: 3, autoBonus: { name: 'Motif pattern in autonomous', pts: 6, req: 40 },
      set: { size: 3, bonus: 3, name: 'pattern match' },
      end: [{ name: 'Partially in base', pts: 5, req: 0 }, { name: 'Fully in base', pts: 10, req: 25 }, { name: 'Full return with partner bonus', pts: 20, req: 55 }],
      collectTime: 0.8, scoreTime: 0.75,
      // Laid out from the official flat field: goals in the left corners, bases and
      // loading zones on the right, alliances mirrored top-to-bottom.
      layout: { mirror: 'y', start: [[0.17, 0.21], [0.92, 0.45]],
        collect: [[0.42, 0.165], [0.585, 0.165], [0.755, 0.165], [0.92, 0.92]],
        low: [0.33, 0.2], high: [0.22, 0.27], end: [0.767, 0.733], aim: { low: [0.3, 0.045], high: [0.06, 0.09] },
        deco: [
          { c: 'grey', fill: 0.5, p: [[0, 0], [0.52, 0], [0.52, 0.045], [0, 0.045]] }, { c: 'grey', fill: 0.5, p: [[0, 1], [0.52, 1], [0.52, 0.955], [0, 0.955]] },
          { c: 'red', fill: 0.85, p: [[0, 0.045], [0.15, 0.045], [0, 0.17]] }, { c: 'blue', fill: 0.85, p: [[0, 0.955], [0.15, 0.955], [0, 0.83]] },
          { c: 'white', p: [[0.1, 0.1], [0.5, 0.5], [0.1, 0.9]] }, { c: 'white', p: [[1, 0.335], [0.835, 0.5], [1, 0.665]] },
          { c: 'white', p: [[0.835, 0], [0.835, 0.165], [1, 0.165]] }, { c: 'white', p: [[0.835, 1], [0.835, 0.835], [1, 0.835]] },
          { c: 'blue', close: true, p: [[0.705, 0.205], [0.83, 0.205], [0.83, 0.33], [0.705, 0.33]] }, { c: 'red', close: true, p: [[0.705, 0.67], [0.83, 0.67], [0.83, 0.795], [0.705, 0.795]] },
        ] },
    },
    {
      // Point values from the season cheat sheet. The sheet does not say how many
      // pieces tip the hive; six is assumed here.
      id: 'biobuzz', real: true, year: 2026, name: 'BIOBUZZ', element: 'pollen', elements: 'pollen and nectar', color: '#f5c518',
      note: 'Assumes six pieces tip the hive. Pieces in the cell pay through the tip rather than one by one, and flower scoring is grouped into three endgame tiers.',
      tagline: 'Launch pollen and nectar into your hive until it tips, then claim the flowers.',
      keys: ['A hive tip is worth 20: launching into the cell is the main game', 'The garden is a safe 1 point for robots that cannot reach the hive', 'First nectar into a flower earns the bonus and ownership'],
      scorer: ['Push Launcher', 'Flywheel Launcher', 'Turreted Launcher'],
      low: { name: 'Garden', pts: 1, auto: 1 }, high: { name: 'Hive Cell', pts: 0, auto: 0, req: 30 },
      autoMult: 1, autoLeave: 3, autoBonus: { name: 'Parks in the loading zone', pts: 5, req: 20 },
      set: { size: 6, bonus: 20, name: 'hive tip' },
      end: [{ name: 'Add to a flower', pts: 2, req: 0 }, { name: 'Claim a flower with the first nectar', pts: 7, req: 35 }, { name: 'Claim and fill two flowers', pts: 16, req: 62 }],
      collectTime: 0.85, scoreTime: 0.85,
      layout: { start: [[0.08, 0.4], [0.08, 0.62]], collect: [[0.08, 0.25], [0.08, 0.5]], low: [0.1, 0.92], high: [0.27, 0.5], end: [0.09, 0.66],
        aim: { low: [0.08, 0.955], high: [0.42, 0.5] },
        deco: [
          { c: 'red', fill: 0.35, p: [[0.34, 0.37], [0.495, 0.37], [0.495, 0.63], [0.34, 0.63]] }, { c: 'blue', fill: 0.35, p: [[0.505, 0.37], [0.66, 0.37], [0.66, 0.63], [0.505, 0.63]] },
          { c: 'red', close: true, p: [[0.34, 0.37], [0.495, 0.37], [0.495, 0.63], [0.34, 0.63]] }, { c: 'blue', close: true, p: [[0.505, 0.37], [0.66, 0.37], [0.66, 0.63], [0.505, 0.63]] },
          { c: 'red', close: true, p: [[0.005, 0.17], [0.085, 0.17], [0.085, 0.33], [0.005, 0.33]] }, { c: 'blue', close: true, p: [[0.995, 0.83], [0.915, 0.83], [0.915, 0.67], [0.995, 0.67]] },
          { c: 'red', p: [[0, 0.99], [0.17, 0.99]] }, { c: 'blue', p: [[1, 0.01], [0.83, 0.01]] },
          { c: 'yellow', fill: 0.95, p: [[0.32, 0], [0.36, 0], [0.36, 0.04], [0.32, 0.04]] }, { c: 'yellow', fill: 0.95, p: [[0.96, 0.32], [1, 0.32], [1, 0.36], [0.96, 0.36]] },
          { c: 'yellow', fill: 0.95, p: [[0, 0.64], [0.04, 0.64], [0.04, 0.68], [0, 0.68]] }, { c: 'yellow', fill: 0.95, p: [[0.64, 0.96], [0.68, 0.96], [0.68, 1], [0.64, 1]] },
        ] },
    },
  ];

  D.SIM = [
    {
      id: 'summit', name: 'SUMMIT STACK', element: 'crate', elements: 'crates', color: '#e8a33d',
      tagline: 'Haul supply crates up the mountain and race to the summit.',
      keys: ['Tall towers reward a strong scoring mechanism', 'Every 4 crates on the tower completes a stack', 'The summit climb is worth a lot'],
      scorer: ['Claw Arm', 'Linear Slides', 'Slides + Turret'],
      low: { name: 'Base Camp', pts: 2 }, high: { name: 'Tower', pts: 5, req: 38 },
      autoMult: 2, autoLeave: 5, set: { size: 4, bonus: 8, name: 'stack' },
      end: [{ name: 'Park at the trailhead', pts: 5, req: 0 }, { name: 'Climb to the ledge', pts: 15, req: 35 }, { name: 'Reach the summit', pts: 35, req: 62 }],
      collectTime: 1, scoreTime: 1.15,
      layout: { start: [[0.08, 0.28], [0.08, 0.72]], collect: [[0.46, 0.12], [0.46, 0.88], [0.3, 0.5]], low: [0.1, 0.5], high: [0.24, 0.3], end: [0.4, 0.62] },
    },
    {
      id: 'tidal', name: 'TIDAL RUSH', element: 'orb', elements: 'orbs', color: '#3db8e8',
      tagline: 'Launch orbs into the tide pools before the water rises.',
      keys: ['Orbs are everywhere, so intake speed drives your cycle count', 'Long field crossings favor a fast drivetrain', 'Autonomous orbs count triple'],
      scorer: ['Push Ramp', 'Flywheel Launcher', 'Turreted Launcher'],
      low: { name: 'Shallow Pool', pts: 1 }, high: { name: 'Deep Pool', pts: 4, req: 32 },
      autoMult: 3, autoLeave: 3, set: { size: 6, bonus: 6, name: 'wave' },
      end: [{ name: 'Park on the beach', pts: 4, req: 0 }, { name: 'Dock on the pier', pts: 12, req: 35 }, { name: 'Balance on the float', pts: 25, req: 60 }],
      collectTime: 0.75, scoreTime: 0.85,
      layout: { start: [[0.08, 0.2], [0.08, 0.8]], collect: [[0.7, 0.2], [0.62, 0.8], [0.5, 0.5]], low: [0.14, 0.5], high: [0.1, 0.36], end: [0.3, 0.84] },
    },
    {
      id: 'orbit', name: 'ORBIT RELAY', element: 'ring', elements: 'rings', color: '#b07cf0',
      tagline: 'Thread rings onto the orbit posts and hang from the station.',
      keys: ['Rings are awkward to grab: invest in the intake', 'Posts need precision more than raw speed', 'Hanging from the station decides close matches'],
      scorer: ['Hook Arm', 'Linear Slides', 'Slides + Wrist'],
      low: { name: 'Ground Post', pts: 2 }, high: { name: 'Orbit Post', pts: 6, req: 42 },
      autoMult: 2, autoLeave: 4, set: { size: 3, bonus: 6, name: 'orbit' },
      end: [{ name: 'Park in the bay', pts: 5, req: 0 }, { name: 'Low hang', pts: 15, req: 38 }, { name: 'High hang', pts: 30, req: 66 }],
      collectTime: 1.35, scoreTime: 1.1,
      layout: { start: [[0.08, 0.3], [0.08, 0.7]], collect: [[0.36, 0.1], [0.36, 0.9], [0.44, 0.5]], low: [0.2, 0.66], high: [0.22, 0.38], end: [0.1, 0.5] },
    },
    {
      id: 'harvest', name: 'HARVEST HAUL', element: 'bale', elements: 'bales', color: '#8bc34a',
      tagline: 'Bring in the harvest and get everyone into the barn before the storm.',
      keys: ['Short cycles: the whole robot matters evenly', 'A reliable robot beats a fancy one here', 'Endgame is modest, cycles are king'],
      scorer: ['Dump Bucket', 'Conveyor Lift', 'Dual Conveyor'],
      low: { name: 'Wagon', pts: 2 }, high: { name: 'Silo', pts: 4, req: 30 },
      autoMult: 2, autoLeave: 6, set: { size: 5, bonus: 10, name: 'full load' },
      end: [{ name: 'Park by the barn', pts: 4, req: 0 }, { name: 'Drive into the barn', pts: 10, req: 30 }, { name: 'Raise the barn door', pts: 20, req: 55 }],
      collectTime: 0.9, scoreTime: 0.9,
      layout: { start: [[0.08, 0.25], [0.08, 0.75]], collect: [[0.34, 0.14], [0.34, 0.86], [0.42, 0.5]], low: [0.14, 0.6], high: [0.14, 0.4], end: [0.24, 0.9] },
    },
    {
      id: 'circuit', name: 'CIRCUIT BREAKER', element: 'cell', elements: 'cells', color: '#f0d43d',
      tagline: 'Slot power cells into the grid and bring the charging station online.',
      keys: ['Completed circuits pay big: keep the cells flowing', 'A strong autonomous sets up the whole match', 'The charging station is hard but worth 40'],
      scorer: ['Pincer Arm', 'Linear Slides', 'Slides + Pivot'],
      low: { name: 'Low Bus', pts: 3 }, high: { name: 'Grid', pts: 5, req: 36 },
      autoMult: 2.5, autoLeave: 5, set: { size: 3, bonus: 9, name: 'circuit' },
      end: [{ name: 'Park in the substation', pts: 3, req: 0 }, { name: 'Dock on the station', pts: 14, req: 40 }, { name: 'Bring the station online', pts: 40, req: 72 }],
      collectTime: 1.1, scoreTime: 1.2,
      layout: { start: [[0.08, 0.3], [0.08, 0.7]], collect: [[0.56, 0.14], [0.56, 0.86], [0.08, 0.92]], low: [0.3, 0.6], high: [0.3, 0.4], end: [0.44, 0.5] },
    },
  ];
  D.GAMES = D.REAL.concat(D.SIM);
  D.game = (id) => D.GAMES.find((g) => g.id === id);
  /* ---- Match strategy per game. defense: how much a defender slows the robot it
     shadows (1 = normal); feed: how quickly a feeder hands pieces to its partner.
     meta: the strategy that wins this game once teams work it out. note: the hint
     a sharp scout picks up at kickoff. ---- */
  D.STRATEGY = {
    powerplay: { defense: 1.45, feed: 0.7, meta: 'defend', note: 'Junctions sit in open field, so a good defender can keep a scorer off its poles.' },
    centerstage: { defense: 0.6, feed: 0.8, meta: 'score', note: 'Trusses and the stage door protect the backdrop: defense does little, cycles win.' },
    intothedeep: { defense: 0.6, feed: 0.8, meta: 'score', note: 'The submersible and baskets are hard to defend: pure scoring wins.' },
    decode: { defense: 0.9, feed: 1.4, meta: 'feed', note: 'Artifacts are everywhere and launching is quick: a partner that feeds a strong shooter is worth more than a second shooter.' },
    biobuzz: { defense: 1.45, feed: 0.9, meta: 'defend', note: 'Flowers are contested late in the match: blocking a scorer pays off.' },
    summit: { defense: 1.0, feed: 0.8, meta: 'score', note: 'Long climbs and stacking: keep both robots scoring.' },
    tidal: { defense: 0.8, feed: 1.4, meta: 'feed', note: 'Orbs everywhere and long crossings: feeding a fast launcher pays.' },
    orbit: { defense: 1.4, feed: 0.8, meta: 'defend', note: 'Posts are slow and precise: a defender in the way costs a lot of time.' },
    harvest: { defense: 0.7, feed: 0.9, meta: 'score', note: 'Short cycles everywhere: two scorers beat any trick.' },
    circuit: { defense: 1.0, feed: 1.2, meta: 'score', note: 'Cells are far from the grid. Feeding helps a slow partner, but two good scorers win.' },
  };
  D.GAMES.forEach((g) => Object.assign(g, D.STRATEGY[g.id] || { defense: 1, feed: 1, meta: 'score' }));
  /* ---- Build style per upgrade project. hours: share of the standard hours; rel: how
     hard the finished upgrade knocks reliability; slip: chance of a setback; wear: added
     to the subsystem on finishing; polish: permanent stat points on finishing. ---- */
  D.EFFORT = {
    rush: { name: 'Rush', hours: 0.7, rel: 1.8, slip: 1.6, wear: 10, polish: 0, desc: '30% fewer hours, but a bigger reliability hit, more setbacks and some wear' },
    std: { name: 'Standard', hours: 1, rel: 1, slip: 1, wear: 0, polish: 0, desc: 'The standard build' },
    thorough: { name: 'Thorough', hours: 1.35, rel: 0.4, slip: 0.5, wear: 0, polish: 1, desc: '35% more hours: a small reliability hit, fewer setbacks and +1 to the stat' },
  };
  /* Setbacks during a build: chance per turn of work, before experience; size as a share of the project. */
  D.SLIP = { chance: 0.14, min: 0.2, max: 0.45 };
  D.SLIP_TEXT = {
    drive: ['A gearbox plate cracked under load and has to be remade', 'The wheels arrived with the wrong bore', 'The chassis came out out of square'],
    intake: ['The intake jams on half the game pieces and needs a redesign', 'A roller shaft bent on the first test', 'The servo mount was printed in the wrong orientation'],
    scorer: ['The slides rack and bind at full extension', 'The CAD didn\'t match the parts that arrived', 'A pivot cracked the first time it lifted a full load'],
    endgame: ['The hook geometry doesn\'t clear the bar', 'The winch line snapped in testing', 'The mechanism is over the size limit and has to be redesigned'],
    software: ['A refactor broke autonomous and nobody committed the old version', 'The odometry drifts and the cause takes a week to find', 'A library update changed every motor direction'],
  };
  /* Practice robot: a second copy of this season's robot for driving and testing. */
  D.PBOT = { partShare: 0.5, hoursBase: 25, hoursPerLevel: 3, minBuilt: 3, practice: 0.25, test: 0.1 };
  /* ---- Worlds hotels. Booking opens when the team qualifies; prices climb every week
     and the closest hotel sells out. driver/morale apply at Worlds. ---- */
  D.HOTELS = {
    near: { name: 'Walking distance', price: 1400, driver: 4, morale: 4, sellsOut: 2, desc: 'Next to the venue: everyone sleeps in and walks over.' },
    mid: { name: 'Shuttle ride', price: 900, driver: 0, morale: 0, desc: 'A twenty-minute shuttle each way.' },
    far: { name: 'Out by the airport', price: 550, driver: -4, morale: -3, desc: 'Cheap, but early buses and late nights.' },
  };
  D.HOTEL_RISE = 0.15; // price rise per week after qualifying
  D.HOTEL_LATE = 0.5; // last-minute markup if nothing is booked by Worlds
  /* ---- Pit spots. Teams that volunteer and do outreach get to pick (pick-a-pit);
     everyone else is assigned one. ---- */
  D.PITS = {
    queue: { name: 'Next to the queue', rel: 3, scout: 0, desc: 'Quick to the field and back: +3 reliability from faster fixes between matches.' },
    stands: { name: 'By the stands', rel: 0, scout: 10, desc: 'Scouts are never far from their seats: +10 scouting accuracy.' },
    corner: { name: 'Far corner', rel: 0, scout: 0, morale: 2, desc: 'Quiet and roomy: +2 morale.' },
  };
  D.PIT_PICK = { outreach: 40, tier: 2 };
  /* ---- Achievements. They are kept across careers in this browser too. ---- */
  const ach = (id, name, desc) => ({ id, name, desc });
  D.ACHIEVEMENTS = [
    ach('firstWin', 'First win', 'Win a match.'),
    ach('playoffs', 'Playoff bound', 'Play in an event\'s playoffs.'),
    ach('captain', 'Top seed', 'Finish qualification ranked first.'),
    ach('unbeaten', 'Unbeaten', 'Go through qualification at an event without a loss.'),
    ach('eventWin', 'Champions', 'Win an event.'),
    ach('underdog', 'Underdog', 'Win an event from the third alliance or lower.'),
    ach('inspire', 'Inspired', 'Win an Inspire Award.'),
    ach('compass', 'True north', 'Win a Compass Award.'),
    ach('worlds', 'Going to Worlds', 'Qualify for the World Championship.'),
    ach('division', 'Division winners', 'Win a division at the World Championship.'),
    ach('worldChamp', 'World Champions', 'Win the World Championship.'),
    ach('worldInspire', 'Best in the world', 'Win the World Inspire Award.'),
    ach('offChamp', 'Summer champions', 'Win an offseason event.'),
    ach('maxed', 'Maxed out', 'Take a subsystem to its highest level.'),
    ach('thorough', 'Measure twice', 'Finish five Thorough builds in one season.'),
    ach('defender', 'Lockdown', 'Win a playoff match while playing defense.'),
    ach('skills', 'Know-how', 'Learn 10 skills.'),
    ach('rep90', 'Household name', 'Reach 90 reputation.'),
    ach('bank', 'Rainy-day fund', 'Have $20,000 in the bank.'),
    ach('flagship', 'Flagship', 'Reach the flagship program tier.'),
    ach('rivalFinal', 'Settled', 'Beat a rival in an event final.'),
    ach('dreams', 'Dream team', 'Make 10 student dreams come true.'),
    ach('lab', 'A place of our own', 'Move into a robotics lab.'),
    ach('friends', 'Old friends', 'Get to know another team as well as it goes.'),
    ach('career', 'The long haul', 'Finish a five-season career.'),
  ];
  /* Match roles (drive team roles are C.ROLES in career.js). */
  D.MATCH_ROLES = { score: 'Score', defend: 'Play defense', feed: 'Feed partner' };

  /* ---- Robot subsystems and the design concepts available for each ---- */
  const c = (id, name, desc, base, per, max, cost, work, rel) => ({ id, name, desc, base, per, max, cost, work, rel });
  D.SUBS = [
    { id: 'drive', name: 'Drivetrain', stat: 'Speed', skill: 'mech', concepts: [
      c('tank', 'Tank Drive', 'Cheap and tough, but slow around the field.', 22, 6, 5, 60, 0.7, 2),
      c('mecanum', 'Mecanum Drive', 'The standard. Strafes, well understood.', 28, 7, 8, 110, 1, 4),
      c('swerve', 'Coaxial Swerve', 'Highest ceiling. Expensive and fragile to develop.', 30, 7, 10, 220, 1.5, 7),
    ] },
    { id: 'intake', name: 'Intake', stat: 'Pickup', skill: 'mech', concepts: [
      c('claw', 'Servo Claw', 'One piece at a time, needs careful lining up.', 22, 6, 5, 30, 0.6, 2),
      c('roller', 'Roller Intake', 'Touch it, own it.', 28, 7, 8, 70, 1, 4),
      c('active', 'Vectored Intake', 'Funnels pieces from any angle. Hard to tune.', 30, 7, 10, 130, 1.4, 6),
    ] },
    { id: 'scorer', name: 'Scoring Mechanism', stat: 'Scoring', skill: 'mech', concepts: [
      c('s1', '', 'Simple and quick to build. Limited reach.', 22, 6, 5, 50, 0.7, 2),
      c('s2', '', 'Reaches the high goal consistently.', 28, 7, 8, 100, 1, 4),
      c('s3', '', 'Scores from anywhere. A serious engineering project.', 30, 7, 10, 190, 1.5, 7),
    ] },
    { id: 'endgame', name: 'Endgame Mechanism', stat: 'Endgame', skill: 'mech', concepts: [
      c('hooks', 'Passive Hooks', 'Light and simple. Slow, tops out early.', 26, 6, 5, 40, 0.6, 2),
      c('winch', 'Winch Lift', 'A dependable powered lift.', 30, 7, 8, 90, 1, 4),
      c('fast', 'Spring-Assist Climber', 'Up in seconds, if it works.', 32, 7, 10, 170, 1.4, 7),
    ] },
    { id: 'software', name: 'Software & Auto', stat: 'Auto', skill: 'soft', concepts: [
      c('timed', 'Timed Paths', 'Drive forward for two seconds and hope.', 20, 6, 5, 10, 0.7, 1),
      c('odo', 'Encoder Odometry', 'Knows where it is, most of the time.', 28, 7, 8, 60, 1, 2),
      c('vision', 'Vision + Dead Wheels', 'Precise, adaptive autonomous. Lots of tuning.', 30, 7, 10, 140, 1.5, 3),
    ] },
  ];
  D.sub = (id) => D.SUBS.find((s) => s.id === id);
  D.concept = (subId, conceptId) => D.sub(subId).concepts.find((x) => x.id === conceptId);

  /* ---- Weekly activities besides subsystem projects ---- */
  D.ACTS = [
    { id: 'test', name: 'Test & Tune', skill: 'mech', desc: 'Raises reliability. Every upgrade knocks it back down.' },
    { id: 'maintain', name: 'Maintenance', skill: 'mech', desc: 'Rebuilds worn mechanisms, most worn first. Uses a spare part now and then.' },
    { id: 'practice', name: 'Driver Practice', skill: 'drive', desc: 'Faster cycles and fewer penalties. Needs a driving robot.' },
    { id: 'portfolio', name: 'Engineering Portfolio', skill: 'biz', desc: 'Documents your season for the judges (Inspire, Think).' },
    { id: 'outreach', name: 'Outreach', skill: 'biz', desc: 'Builds reputation, recruits and the Connect award case.' },
    { id: 'fundraise', name: 'Fundraising', skill: 'biz', desc: 'Car washes, bake sales and grant writing.' },
    { id: 'training', name: 'Student Training', skill: null, desc: 'Workshops that raise individual students\' skills for the long run.' },
  ];

  /* ---- Morale boosts, bought from the Team page. Cost is per student; every:
     how many turns (weeks in season, months in the offseason) between uses;
     season: once per season. ---- */
  D.MORALE_ACTS = [
    { id: 'pizza', name: 'Pizza night', perStudent: 7, morale: 4, every: 1, desc: 'Dinner for everyone after a long build session.' },
    { id: 'outing', name: 'Team outing', perStudent: 25, morale: 10, every: 4, desc: 'Laser tag, bowling or a science museum. Once every 4 turns.' },
    { id: 'swag', name: 'Team shirts', perStudent: 30, morale: 7, rep: 1, season: true, desc: 'Matching shirts for events and stickers for the pit. Once a season; other teams notice too.' },
  ];
  /* A light week trades hours for morale (the opposite of overtime). */
  D.LIGHT_WEEK = { hours: 15, morale: 5 };

  /* ---- Skill tree: team know-how, studied with hours like any other job, in or
     out of season, several at once if you like. Each skill needs the one named
     in req first (at level 1). Skills are kept for good. Most skills can be
     studied up to SKILL_MAX levels: each level costs more hours and makes the
     effect stronger. Skills that only unlock a design concept have one level. ---- */
  const sk = (id, branch, name, hours, req, desc, max) => ({ id, branch, name, hours, req, desc, max: max || 3 });
  D.BRANCHES = { mech: 'Mechanical', shoot: 'Shooter', elec: 'Electrical', soft: 'Software', drive: 'Drive Team & Pit', biz: 'Business' };
  /* Which student skill (and mentor area) a branch is studied with. */
  D.BRANCH_SKILL = { mech: 'mech', shoot: 'mech', elec: 'soft', soft: 'soft', drive: 'drive', biz: 'biz' };
  D.SKILLS = [
    sk('cad', 'mech', 'CAD & Design Reviews', 40, null, 'Mechanical projects take 10% fewer hours.'),
    sk('fab', 'mech', 'Custom Fabrication', 60, 'cad', 'Upgrades knock reliability down 40% less.'),
    sk('swerve', 'mech', 'Swerve Drive Design', 90, 'fab', 'Unlocks the Coaxial Swerve drivetrain.', 1),
    sk('mechs', 'mech', 'Advanced Mechanisms', 90, 'fab', 'Unlocks the advanced intake, scoring and endgame concepts.', 1),
    sk('flywheel', 'shoot', 'Flywheel Tuning', 40, null, '+4 Scoring in launcher games, +1 in others.'),
    sk('ballistics', 'shoot', 'Trajectory Modelling', 60, 'flywheel', '+3 Auto and +2 Scoring in launcher games.'),
    sk('feeder', 'shoot', 'Feeder & Indexer Design', 60, 'flywheel', 'Scoring upgrades take 15% fewer hours in launcher games.'),
    sk('autoaim', 'shoot', 'Auto-Aim', 90, 'ballistics', '+5 Scoring in launcher games.'),
    sk('wiring', 'elec', 'Clean Wiring', 30, null, '+3 reliability at events: fewer loose connectors.'),
    sk('power', 'elec', 'Power Management', 50, 'wiring', 'Upgrades knock reliability down 20% less; fewer brownouts.'),
    sk('sensors', 'elec', 'Sensor Integration', 60, 'wiring', '+3 Auto from better sensing.'),
    sk('motorctl', 'elec', 'Motor Control Tuning', 80, 'power', '+3 Speed and +2 Endgame from tuned current limits and PID.'),
    sk('vcs', 'soft', 'Version Control & Code Reviews', 30, null, 'Software projects take 15% fewer hours.'),
    sk('paths', 'soft', 'Path Following', 60, 'vcs', '+5 Auto once software is started.'),
    sk('vision', 'soft', 'Computer Vision', 90, 'paths', 'Unlocks the Vision + Dead Wheels software concept.', 1),
    sk('assist', 'soft', 'Driver-Assist Automation', 80, 'paths', '+6 drive team rating.'),
    sk('drills', 'drive', 'Structured Drive Practice', 30, null, 'Driver practice is 25% more effective.'),
    sk('checklists', 'drive', 'Pit Crew Checklists', 50, 'drills', 'Test & Tune is 25% more effective and reliability can reach 99.'),
    sk('strategy', 'drive', 'Match Strategy', 70, 'drills', '+5 drive team rating.'),
    sk('scouting', 'drive', 'Match Scouting', 40, 'drills', 'Scouting reports at events are much more accurate.'),
    sk('brand', 'biz', 'Team Branding', 30, null, 'Outreach is 25% more effective.'),
    sk('deck', 'biz', 'Sponsor Pitch Deck', 50, 'brand', 'Sponsor pitches are 15 points more likely to succeed.'),
    sk('grants', 'biz', 'Grant Writing', 60, 'brand', 'Fundraising brings in 30% more.'),
    sk('judging', 'biz', 'Portfolio & Judging Prep', 60, 'brand', 'Portfolio work is 30% more effective.'),
  ];
  D.skill = (id) => D.SKILLS.find((x) => x.id === id);
  /* Level n of a skill costs hours × LEVEL_COST[n - 1]; its effect is × LEVEL_POWER[n - 1]. */
  D.SKILL_LEVEL_COST = [1, 1.75, 2.5];
  D.SKILL_LEVEL_POWER = [1, 1.5, 2];
  /* Design concepts that need a skill before the team can build them. */
  D.CONCEPT_REQ = { swerve: 'swerve', active: 'mechs', s3: 'mechs', fast: 'mechs', vision: 'vision' };
  /* Skills that make an activity's hours go further. */
  D.SKILL_EFF = { practice: ['drills', 0.25], test: ['checklists', 0.25], outreach: ['brand', 0.25], fundraise: ['grants', 0.3], portfolio: ['judging', 0.3] };

  /* ---- Offseason events: optional summer tournaments played with last
     season's robot and game. month is an index into D.MONTHS. ---- */
  D.OFFSEASON = [
    { id: 'scrimmage', month: 1, name: 'Summer Scrimmage', tier: 'local', fee: 60, minRep: 0, desc: 'A relaxed local event. Mostly newer teams.' },
    { id: 'invitational', month: 2, name: 'Midsummer Invitational', tier: 'elite', fee: 250, minRep: 40, desc: 'The region\'s strongest programs, by invitation.' },
    { id: 'classic', month: 3, name: 'Preseason Classic', tier: 'open', fee: 120, minRep: 0, desc: 'An open tournament to close out the summer.' },
  ];
  /* ---- World Championship: eight divisions of this many teams. The division
     winners meet on the da Vinci field: a round robin, then the top two play
     the finals. ---- */
  D.WORLDS_DIVISIONS = ['Edison', 'Franklin', 'Goodall', 'Jackson', 'Jemison', 'Lovelace', 'Ochoa', 'Ross'];
  D.WORLDS_DIVISION_SIZE = 44; // a multiple of 4, for the match schedule
  /* ---- Premier Events: summer capstone events, by invitation from a Regional
     Championship. A team that earns one picks a single Premier Event, held the
     following June or July and played with last season's robot. A team that
     advances to Worlds cannot also take a Premier Event spot. Fees are the real
     ones (they include more than entry); level is the average rival rating. ---- */
  D.PREMIER = [
    { id: 'p_newengland', month: 1, name: 'New England Premier Event', place: 'West Springfield, Massachusetts', fee: 1500, size: 32, level: 60, desc: 'A big East Coast field in a fairground arena.' },
    { id: 'p_kentucky', month: 1, name: 'Kentucky Premier Event', place: 'Lexington, Kentucky', fee: 1500, size: 40, level: 62, desc: 'One of the largest Premier Events, with teams from across the Midwest and South.' },
    { id: 'p_west', month: 1, name: 'West Coast Premier Event', place: 'Anaheim, California', fee: 2000, size: 40, level: 64, desc: 'Deep West Coast field. Expensive, and very good.' },
    { id: 'p_europe', month: 2, name: 'European Premier Event', place: 'Bucharest, Romania', fee: 2000, size: 40, level: 68, desc: 'Hosted in Romania, against some of the strongest teams in the world.' },
    { id: 'p_chicago', month: 2, name: 'Chicago Premier Event', place: 'Chicago, Illinois', fee: 800, size: 24, level: 56, desc: 'The smallest and cheapest Premier Event: a tight 24-team field.' },
    { id: 'p_australia', month: 2, name: 'Australia Premier Event', place: 'Sydney, Australia', fee: 2500, size: 24, level: 54, desc: 'A friendly field, a long way from almost everyone.' },
  ];
  /* ---- Offseason robot: built in stages over the summer for offseason events.
     A rookie builds one from scratch for a practice game; a returning team
     rebuilds last season's robot. hours are standard hours, cost is cash. ---- */
  D.OFFBOT = {
    stages: 3,
    fresh: { hours: [40, 45, 55], cost: [300, 250, 250], per: 10, base: { speed: 30, intake: 30, scorer: 30, endgame: 24, auto: 20, rel: 72 } },
    rebuild: { hours: [25, 35, 45], cost: [150, 200, 250], per: 5 },
  };
  /* ---- Summer projects: one-off jobs for the offseason months, each done at
     most once a summer. hours are standard hours; skill is the efficiency
     they use; cost is paid when the project starts; fx lands when it is
     finished (work: fraction off this season's hours for those subsystems). ---- */
  const sp = (id, name, hours, cost, skill, fx, desc, need) => ({ id, name, hours, cost, skill, fx, desc, need });
  D.SUMMER = [
    sp('camp', 'Robotics summer camp', 40, 200, 'biz', { outreach: 12, money: 700, rep: 1 }, 'A week-long camp for middle schoolers. Tuition covers the kits and then some.'),
    sp('codelib', 'Rewrite the code library', 35, 0, 'soft', { work: { software: 0.2 } }, 'Clean up last year\'s code into a shared library: this season\'s software work goes faster.'),
    sp('protolib', 'Mechanism prototype library', 40, 150, 'mech', { work: { intake: 0.12, scorer: 0.12, endgame: 0.12 } }, 'Build and test common mechanisms before the reveal, so the real ones go quicker.'),
    sp('drivecamp', 'Driver boot camp', 25, 0, 'drive', { practice: 15, train: 1 }, 'Drills and timed runs on the offseason robot.', 'robot'),
    sp('tour', 'Sponsor pitch tour', 25, 0, 'biz', { money: 900, rep: 1 }, 'Visit local businesses with a robot and a slide deck.'),
    sp('overhaul', 'Workshop overhaul', 20, 0, 'mech', { morale: 10, parts: { hardware: 10, structure: 4 } }, 'Sort, label and fix up the workshop. Something always turns up in the back of a drawer.'),
    sp('notebook', 'Engineering notebook head start', 20, 0, 'biz', { portfolio: 10 }, 'Document the summer\'s work and set up the notebook before the season rush.'),
    sp('alumni', 'Alumni night', 15, 100, 'biz', { morale: 6, rep: 1, train: 3 }, 'Invite graduates back to teach a workshop and tell stories.'),
  ];
  D.summer = (id) => D.SUMMER.find((x) => x.id === id);
  /* ---- Mentor backgrounds: flavour only. ---- */
  D.MENTOR_BG = ['Mechanical engineer', 'Software developer', 'Retired machinist', 'Parent volunteer', 'College engineering student', 'Former FTC student',
    'High school physics teacher', 'Electrician', 'Small business owner', 'Former FRC 2147 student', 'Former FRC 4513 mentor', 'Aerospace technician'];
  /* ---- Program growth. A program moves up a tier at the end of a season once
     it meets the next tier's bar; it never moves down. funding is paid by the
     school each season, roster is the most students the team can carry. ---- */
  D.PROGRAM = [
    { name: 'Garage club', funding: 0, roster: 15, desc: 'A handful of students and a borrowed corner of a workshop.' },
    { name: 'School team', funding: 1000, roster: 16, need: { seasons: 1, rep: 28 }, desc: 'The school recognises the team and chips in for the season. A B team becomes possible.' },
    { name: 'Established program', funding: 2500, roster: 18, need: { seasons: 2, rep: 48, met: 2 }, desc: 'A real line in the school budget and a waiting list of students.' },
    { name: 'Flagship program', funding: 5000, roster: 20, need: { seasons: 3, rep: 68, banners: 2 }, desc: 'The program the district points to: a full budget and students who join for it.' },
  ];
  /* ---- A B team: a second FTC team of newer students, coached by the program. ---- */
  D.BTEAM = { start: 800, renew: 500, hoursWeek: 4, hoursMonth: 12, minTier: 1, promote: 2 };
  /* ---- FIRST LEGO League feeder teams the program starts and mentors. ---- */
  D.FLL = { start: 400, renew: 150, max: 3, hoursWeek: 3, hoursMonth: 10, outreachWeek: 1.5, outreachMonth: 4, names: ['Juniors', 'Cubs', 'Sparks', 'Bricks', 'Minis'] };
  /* ---- Wear: matches and driving wear the robot out. Each built subsystem
     gains match (+level × perLevel) wear per match played and practice wear
     per standard hour of driver practice. Wear costs reliability and, past
     statFrom, that subsystem's stat. Maintenance removes wear and uses one
     part per partEvery points. ---- */
  D.WEAR = { match: 2.2, perLevel: 0.12, practice: 0.06, rel: 0.15, statFrom: 60, stat: 0.25, partEvery: 25 };
  /* ---- Kickoff community: starter bots and the Open Alliance ----
     A starter bot is the vendors' reference robot for the new game: a kit that gives every
     unbuilt subsystem a working level 1 in one week of assembly. Open Alliance teams share
     their build in public: hours each turn for the write-ups, in return for ideas from the
     other members (less work on every subsystem), reputation and outreach. */
  D.STARTER = { cost: 480, hours: 20, concepts: { drive: 'mecanum', intake: 'roller', scorer: 's1', endgame: 'hooks', software: 'timed' } };
  D.OPEN_ALLIANCE = { hoursWeek: 4, hoursMonth: 10, work: 0.06, rep: 0.3, outreach: 1, leaveRep: 1 };
  D.HOURS = { perStudentWeek: 5, weekBase: 10, perStudentMonth: 18, monthBase: 30, fundCapWeek: 20, fundCapMonth: 60 };

  /* ---- Season field kits: this year's game elements to practise on. Preordered
     kits arrive at kickoff; later orders cost more and take time to ship. ---- */
  D.FIELD_KITS = {
    half: { name: 'Half Field Game Set', price: 300, desc: 'One alliance\'s side of this season\'s field', bonus: { practice: 0.2, test: 0.2, software: 0.1 } },
    full: { name: 'Full Field Game Set', price: 550, desc: 'Every element of this season\'s field', bonus: { practice: 0.4, test: 0.4, software: 0.2 } },
  };
  D.FIELD_MARKUP = 0.4;
  D.FIELD_DELAY = 2; // weeks to arrive when ordered after kickoff

  D.FACILITIES = [
    { id: 'printer', cat: 'Build', name: '3D Printer', cost: 400, desc: '+10% build speed' },
    { id: 'cnc', cat: 'Build', name: 'CNC Router', cost: 1500, desc: '+15% build speed' },
    { id: 'lathe', cat: 'Build', name: 'Lathe & Mini Mill', cost: 1800, desc: '+10% build speed: custom shafts and hubs in-house' },
    { id: 'sensors', cat: 'Software & electrical', name: 'Sensor & Odometry Kit', cost: 500, desc: '+20% software progress' },
    { id: 'laptops', cat: 'Software & electrical', name: 'Team Laptops', cost: 700, desc: '+10% software and portfolio' },
    { id: 'bench', cat: 'Software & electrical', name: 'Electronics Bench', cost: 450, desc: '+20% testing: soldering station, crimpers and a bench supply' },
    { id: 'batteries', cat: 'Software & electrical', name: 'Battery Charging Station', cost: 250, desc: '+2 reliability at events: every battery goes on the field full' },
    { id: 'field', cat: 'Driving', name: 'Field Perimeter & Tiles', cost: 700, desc: '+30% driver practice and testing, every season' },
    { id: 'practicebot', cat: 'Driving', name: 'Practice Drivetrain', cost: 900, desc: '+20% driver practice: drivers train while the real robot is in pieces' },
    { id: 'pit', cat: 'Team', name: 'Pit Display & Banner', cost: 300, desc: '+15% outreach and fundraising' },
    { id: 'camera', cat: 'Team', name: 'Camera & Editing Kit', cost: 350, desc: '+10% portfolio and outreach: build videos and photos' },
    { id: 'space', cat: 'Team', name: 'Bigger Workshop', cost: 2200, desc: '+6 team hours per week, +1 mentor slot' },
    { id: 'van', cat: 'Team', name: 'Team Van & Trailer', cost: 3000, desc: '25% off event entry and travel' },
  ];

  /* ---- Vendor products. A few launch each summer and last one season. ---- */
  const v = (id, vendor, name, cost, sub, kind, value, desc) => ({ id, vendor, name, cost, sub, kind, value, desc });
  D.VENDOR = [
    v('chassis', 'Pinion Labs', 'Pre-cut Chassis Kit', 350, 'drive', 'work', 0.3, 'Drivetrain upgrades take 30% less work'),
    v('modules', 'Gridline Robotics', 'Low-friction Wheel Modules', 400, 'drive', 'stat', 5, '+5 Speed once the drivetrain is built'),
    v('servo', 'TorqueWorks', 'High-torque Servo Line', 220, 'intake', 'stat', 5, '+5 Pickup once the intake is built'),
    v('slides', 'Gridline Robotics', 'Belt-driven Slide Kit', 300, 'scorer', 'work', 0.25, 'Scoring mechanism upgrades take 25% less work'),
    v('bulk', 'TorqueWorks', 'Team Discount Program', 150, null, 'discount', 0.15, 'All parts cost 15% less this season'),
    v('winch', 'Volt & Bolt', 'Compact Winch Gearbox', 240, 'endgame', 'stat', 6, '+6 Endgame once the mechanism is built'),
    v('optical', 'Pinion Labs', 'Optical Odometry Sensor', 280, 'software', 'stat', 6, '+6 Auto once software is started'),
    v('camera', 'Volt & Bolt', 'Smart Camera v2', 200, 'software', 'work', 0.25, 'Software upgrades take 25% less work'),
  ];

  D.CAREER_SEASONS = 5;

  /* ---- Parts. Upgrades are built from these; leftovers and half of last
     year's robot carry into the next season. ---- */
  D.PARTS = [
    { id: 'motor', name: 'DC Motor', price: 30 },
    { id: 'servo', name: 'Servo', price: 20 },
    { id: 'structure', name: 'Structure Kit', price: 10, desc: 'Channel, plates and brackets' },
    { id: 'wheels', name: 'Wheel Set', price: 35 },
    { id: 'sensor', name: 'Sensor', price: 30 },
    { id: 'hardware', name: 'Hardware Pack', price: 5, desc: 'Screws, bearings, belts and wire' },
  ];
  D.part = (id) => D.PARTS.find((p) => p.id === id);
  D.IN_SEASON_MARKUP = 0.25; // rush shipping once the season is on
  /* Shop stock. Shelves are full all offseason, halve in the kickoff rush, then
     refill by RESTOCK of the maximum each week unless that part sells out. */
  D.STOCK_MAX = { motor: 24, servo: 20, structure: 36, wheels: 10, sensor: 14, hardware: 48 };
  D.RESTOCK = 0.4;
  /* Each week a few parts may sell out for that week. rush/normal give the
     chance of each sell-out roll (two rolls a week in the kickoff rush, one
     after); weight is how likely each part is to be the one that goes, so
     specialty parts sell out far more often than structure and hardware. */
  D.SELLOUT = { rush: [1, 0.4], rushWeeks: 4, normal: [0.3], weight: { motor: 3, servo: 2, sensor: 2, wheels: 2, structure: 0.6, hardware: 0.4 } };
  /** A second vendor always has stock, at a premium on top of the shop price. */
  D.ALT_VENDOR = { name: 'a second vendor', markup: 0.6 };
  D.SALVAGE = 0.5;
  D.STARTER_PARTS = { motor: 2, servo: 2, structure: 6, wheels: 1, sensor: 0, hardware: 10 };
  /* Parts for one level of each concept. Levels 4-6 need double, 7-9 triple, 10 four times. */
  D.RECIPES = {
    drive: { tank: { motor: 1, wheels: 1, structure: 1 }, mecanum: { motor: 2, wheels: 1, structure: 2, hardware: 2 }, swerve: { motor: 2, servo: 2, wheels: 2, structure: 3, sensor: 1, hardware: 4 } },
    intake: { claw: { servo: 1, structure: 1, hardware: 1 }, roller: { motor: 1, servo: 1, structure: 2, hardware: 2 }, active: { motor: 2, servo: 2, structure: 3, sensor: 1 } },
    scorer: { s1: { motor: 1, servo: 1, structure: 1 }, s2: { motor: 2, servo: 1, structure: 3, hardware: 2 }, s3: { motor: 3, servo: 2, structure: 4, sensor: 1, hardware: 4 } },
    endgame: { hooks: { servo: 1, structure: 3 }, winch: { motor: 2, structure: 3, hardware: 3 }, fast: { motor: 2, servo: 2, structure: 5, sensor: 1, hardware: 4 } },
    software: { timed: { hardware: 2 }, odo: { sensor: 2, hardware: 2 }, vision: { sensor: 5, hardware: 3 } },
  };

  /* ---- Inbox: decisions that land on the manager's desk. fx keys: money, rep,
     morale, hours (this turn), rel, practice, portfolio, outreach, train (skill
     gains), parts, loseMentor. risk: { p, win: { fx, text }, lose: { fx, text } }. ---- */
  const o = (label, fx, risk, after) => ({ label, fx: fx || {}, risk, after });
  D.INBOX = [
    { id: 'frcshop', when: 'any', from: 'FRC 4513', title: 'Machine shop time', body: 'The FRC team across town, 4513, has a free weekend on their machine shop and offers your team a slot. Their mentors will supervise.',
      options: [o('Send the build team with a parts list', { hours: -6, money: -60, rel: 3, train: 2 }, null, 'The build team came back with a box of perfectly machined parts and strong opinions about tolerances.'), o('Send a couple of students to learn', { hours: -3, train: 2 }), o('Thanks, but not this time')] },
    { id: 'frcbuild', when: 'season', need: 'many', from: '{student}', title: 'Two robots at once', body: '{student} has been asked to join an FRC team for build season too. It means fewer hours here for a few weeks.',
      options: [o('Go for it, and bring back what you learn', { hours: -8, morale: 4, skillUp: 6 }, null, '{student} came back talking about swerve modules and bumper rules, and taught the rest of the team a few tricks.'), o('Ask them to stay focused on FTC', { morale: -4 })] },
    { id: 'decade', when: 'any', need: 'decade', from: 'Team captain', title: 'Ten years of {mentor}',
      body: '{mentor} first walked into a robotics room as a rookie on team 23383 and never really left: this is their tenth year with the program, student years included. The students found out, and they want to make a very big deal of it.',
      options: [o('Let them throw the surprise party', { money: -150, morale: 14, rep: 1 }, null, 'Banner, cake, a slideshow with some truly embarrassing build photos. {mentor} pretended not to cry.'),
        o('Help them track down the alumni of 23511, the first team {mentor} ever mentored, for a tribute video', { hours: -6, morale: 10, outreach: 5, portfolio: 3 }, null, 'Messages poured in from the 23511 alumni, now at colleges and jobs all over. The video got played twice at the end-of-season banquet.'),
        o('A card signed by everyone', { morale: 5 }, null, '{mentor} pinned it above the workbench.')] },
    { id: 'demo', when: 'any', need: 'sponsor', from: '{sponsor}', title: 'Demo day invitation', body: '{sponsor} would like the team to show a robot at their office open day.',
      options: [o('Send the whole team', { hours: -12, money: 400, rep: 2 }), o('Send two students', { hours: -4, money: 150 }), o('Decline politely', { rep: -1 })] },
    { id: 'assembly', when: 'any', from: 'School principal', title: 'School assembly', body: 'The principal asks for a robot demonstration at the next school assembly.',
      options: [o('Put on a show', { hours: -8, outreach: 6, rep: 1 }), o('Send a short video', { hours: -2, outreach: 2 }), o('Not this time')] },
    { id: 'motor', when: 'season', need: 'robot', from: 'Build lead', title: 'Burned-out motor', body: 'A drive motor burned out during testing.',
      options: [o('Order a replacement', { money: -45 }), o('Rebuild it in-house', { hours: -6, rel: -2 }), o('Run it as it is', { rel: -9 })] },
    { id: 'dispute', when: 'season', from: 'Team captain', title: 'Design disagreement', body: 'Two sub-teams cannot agree on the design direction and work has stalled.',
      options: [o('Hold a mentor-led design review', { hours: -5, morale: 6 }), o('Prototype both ideas', { hours: -10, morale: 3, train: 3 }), o('Make the call yourself', { morale: -5 })] },
    { id: 'scrimmage', when: 'season', need: 'robot', from: 'A neighbouring team', title: 'Scrimmage invitation', body: 'A nearby team is hosting a scrimmage this weekend and has a spot for you.',
      options: [o('Go', { money: -40, hours: -8, practice: 8, rel: 3 }), o('Stay and build')] },
    { id: 'exams', when: 'season', from: 'Students', title: 'Exam week', body: 'It is exam week and the students are stretched thin.',
      options: [o('Lighten the schedule', { hours: -15, morale: 8 }), o('Keep the schedule', { morale: -8 })] },
    { id: 'grant', when: 'any', from: 'Community foundation', title: 'Grant deadline', body: 'A STEM grant is open, but the application is due right away.',
      options: [o('Write the application', { hours: -10 }, { p: 0.55, win: { fx: { money: 1000 }, text: 'The grant came through: {amount}.' }, lose: { fx: {}, text: 'The application was not selected.' } }), o('Skip it')] },
    { id: 'parent', when: 'any', from: 'A team parent', title: 'Offer of support', body: 'A parent wants to support the team and asks what would help most.',
      options: [o('A donation', { money: 300 }), o('Parts for the robot', { parts: { motor: 2, servo: 2, structure: 4 } }), o('Snacks for build meetings', { morale: 8 })] },
    { id: 'library', when: 'any', from: 'Public library', title: 'STEM night', body: 'The library would like the team to run a STEM night for local kids.',
      options: [o('Run the full event', { hours: -8, outreach: 8, rep: 1.5 }), o('Send flyers and a display', { hours: -2, outreach: 3 }), o('Decline')] },
    { id: 'clearance', when: 'pre', from: 'Parts vendor', title: 'Clearance bundle', body: 'End-of-season clearance: a mixed bundle of parts for $150, well under list price.',
      options: [o('Buy the bundle', { money: -150, parts: { motor: 4, servo: 1, structure: 6, hardware: 8 } }), o('Pass')] },
    { id: 'rookie', when: 'season', from: 'A rookie team', title: 'A team needs help', body: 'A rookie team is struggling with their drivetrain and asks if you can help.',
      options: [o('Send students to help', { hours: -6, rep: 2, outreach: 4 }), o('Share your code and CAD', { hours: -2, rep: 1, outreach: 2 }), o('Too busy right now')] },
    { id: 'allnighter', when: 'season', from: 'Students', title: 'All-nighter request', body: 'The build team wants to pull an all-nighter to get ahead.',
      options: [o('Allow it', { hours: 12, morale: -6 }), o('Send everyone home', { morale: 2 })] },
    { id: 'press', when: 'any', from: 'Local newspaper', title: 'Interview request', body: 'A reporter wants to write a feature on the team.',
      options: [o('Do the interview', { hours: -3, rep: 2 }), o('Decline')] },
    { id: 'tool', when: 'any', from: 'Workshop', title: 'Broken band saw', body: 'The band saw has stopped working.',
      options: [o('Pay for the repair', { money: -120 }), o('Work around it', { hours: -8 })] },
    { id: 'reimburse', when: 'any', need: 'mentor', from: '{mentor}', title: 'Travel costs', body: '{mentor} has been covering travel out of pocket and asks about reimbursement.',
      options: [o('Reimburse them', { money: -150, morale: 3 }), o('Explain that the budget is tight', {}, { p: 0.7, win: { fx: {}, text: '{mentor} understands.' }, lose: { fx: { loseMentor: true }, text: '{mentor} steps back from the team.' } })] },
    { id: 'judge', when: 'season', from: 'A veteran judge', title: 'Portfolio review', body: 'A veteran judge offers to look over your engineering portfolio.',
      options: [o('Take the review', { hours: -4, portfolio: 7 }), o('No time')] },
    { id: 'shirts', when: 'pre', from: 'Students', title: 'Team shirts', body: 'The students want to order team shirts and pins for the season.',
      options: [o('Order them', { money: -200, morale: 6, rep: 1 }), o('Reuse last year\'s', { morale: -2 })] },
    { id: 'flu', when: 'season', from: 'School nurse', title: 'Flu going round', body: 'Half the school is sniffling and a few students have already gone home sick.',
      options: [o('Cancel a couple of meetings', { hours: -18, morale: 3 }), o('Mask up and push on', {}, { p: 0.55, win: { fx: {}, text: 'Nobody else caught it.' }, lose: { fx: { hours: -26, morale: -6 }, text: 'It swept through the team anyway.' } })] },
    { id: 'space', when: 'any', from: 'School facilities', title: 'Workshop needed', body: 'The school needs your workshop for a week for standardised testing.',
      options: [o('Move into a parent\'s garage', { hours: -6, morale: -2 }), o('Rent a storage unit and keep going', { money: -200 }), o('Push back on the request', {}, { p: 0.5, win: { fx: { rep: 1 }, text: 'The school found another room.' }, lose: { fx: { hours: -14, rep: -1 }, text: 'The school insisted, and the argument cost you goodwill.' } })] },
    { id: 'trash', when: 'season', from: 'Team captain', title: 'Trash talk online', body: 'A rival team has been mocking your robot on social media.',
      options: [o('Reply with class', { rep: 1, morale: 2 }), o('Ignore it'), o('Fire back', {}, { p: 0.4, win: { fx: { morale: 8 }, text: 'The reply went over well and the team is fired up.' }, lose: { fx: { rep: -3, morale: -2 }, text: 'It turned into a mess that judges heard about.' } })] },
    { id: 'match', when: 'any', need: 'sponsor', from: '{sponsor}', title: 'Matching funds', body: '{sponsor} will match whatever the team raises at a fundraiser this month.',
      options: [o('Run a car wash', { hours: -10 }, { p: 0.7, win: { fx: { money: 700 }, text: 'Sunny day, long queue: {amount} with the match.' }, lose: { fx: { money: 200 }, text: 'It rained. {amount} with the match.' } }), o('Not this time')] },
    { id: 'beta', when: 'any', from: 'Parts vendor', title: 'Beta test program', body: 'A vendor wants a team to beta test new motors and sensors and write up feedback.',
      options: [o('Sign up', { hours: -6, parts: { motor: 2, sensor: 2 }, portfolio: 3 }), o('Decline')] },
    { id: 'tv', when: 'any', from: 'Local TV station', title: 'TV segment', body: 'The evening news wants to film the team for a two-minute segment.',
      options: [o('Roll out the red carpet', { hours: -6, rep: 3, outreach: 3 }), o('A quick interview', { hours: -2, rep: 1 }), o('Decline')] },
    { id: 'transfer', when: 'any', need: 'space', from: 'Guidance office', title: 'Transfer student', body: 'A student who competed on a strong team in another state has just transferred in and wants to join.',
      options: [o('Welcome them aboard', { recruit: 1, morale: 2 }), o('The roster is set')] },
    { id: 'burnout', when: 'season', need: 'many', from: 'Team captain', title: 'Student burning out', body: '{student} is overwhelmed and thinking about quitting the team.',
      options: [o('Give them a week off', { hours: -6, morale: 2 }), o('Talk it through', {}, { p: 0.6, win: { fx: { morale: 4 }, text: '{student} is staying and feels better for it.' }, lose: { fx: { loseStudent: true, morale: -3 }, text: '{student} decided to leave the team.' } }), o('Let them go', { loseStudent: true, morale: -2 })] },
    { id: 'volunteer', when: 'any', need: 'slot', from: 'Local engineer', title: 'A volunteer mentor', body: 'A retired engineer read about the team and offers to mentor for free.',
      options: [o('Bring them on', { addMentor: true }), o('Not right now')] },
    { id: 'leak', when: 'any', from: 'Workshop', title: 'Roof leak', body: 'The workshop roof leaked overnight and a shelf of parts is soaked.',
      options: [o('Dry and salvage everything', { hours: -8 }), o('Replace what got wet', { money: -180 }), o('Write it off', { parts: { structure: -3, hardware: -4 } })] },
    { id: 'scholar', when: 'any', need: 'senior', from: '{senior}', title: 'Scholarship interview', body: '{senior} has a scholarship interview and asks you for a letter and a robot demo.',
      options: [o('Write the letter and run the demo', { hours: -3, morale: 4, rep: 1 }), o('Just the letter', { morale: 2 }), o('Too busy', { morale: -3 })] },
    { id: 'hack', when: 'any', from: 'University club', title: 'Weekend hackathon', body: 'A university robotics club is running a weekend hackathon for high schoolers.',
      options: [o('Send a team', { hours: -8, train: 4, morale: 3 }), o('Skip it')] },
    { id: 'volevent', when: 'any', from: 'Event organisers', title: 'Volunteers wanted', body: 'The regional event organisers are short of volunteers.',
      options: [o('Volunteer as a team', { hours: -8, rep: 2, outreach: 3 }), o('Send a couple of students', { hours: -2, rep: 0.5 }), o('Not this time')] },
    { id: 'tiles', when: 'pre', from: 'Team 23383', title: 'Used field tiles', body: 'Team 23383 is upgrading and selling their old field tiles and perimeter cheap. They say the tiles have seen a lot of good seasons.',
      options: [o('Buy them', { money: -250, practice: 6 }), o('Pass')] },
    { id: 'crowd', when: 'any', from: 'Students', title: 'Crowdfunding idea', body: 'The students want to launch an online crowdfunding campaign.',
      options: [o('Go for it', { hours: -6 }, { p: 0.5, win: { fx: { money: 900, outreach: 2 }, text: 'The campaign took off: {amount}.' }, lose: { fx: { money: 120 }, text: 'Only friends and family chipped in: {amount}.' } }), o('Not our style')] },
    { id: 'drop', when: 'season', need: 'robot', from: 'Build lead', title: 'Robot dropped', body: 'The robot slid off a cart and hit the floor hard.',
      options: [o('Full teardown and repair', { hours: -8 }), o('Order new parts', { money: -90, rel: -1 }), o('Quick patch', { rel: -7 })] },
    { id: 'clash', when: 'season', from: 'Students', title: 'Schedule clash', body: 'The school play and a big game are on the same week as your build plan.',
      options: [o('Give everyone the week', { hours: -10, morale: 5 }), o('Hold practice anyway', { morale: -6, practice: 4 })] },
    { id: 'complaint', when: 'any', from: 'A team parent', title: 'Late nights', body: 'A parent complains that meetings run too late.',
      options: [o('End meetings earlier', { hours: -8 }), o('Explain the season\'s demands', {}, { p: 0.6, win: { fx: {}, text: 'The parent came round.' }, lose: { fx: { rep: -2, morale: -4 }, text: 'The complaint went to the principal.' } })] },
    { id: 'board', when: 'any', from: 'School district', title: 'School board presentation', body: 'The district has a STEM fund and invites the team to present at the next board meeting.',
      options: [o('Prepare a presentation', { hours: -4 }, { p: 0.65, win: { fx: { money: 750, rep: 1 }, text: 'The board approved {amount}.' }, lose: { fx: { rep: 0.5 }, text: 'No money this time, but the board was impressed.' } }), o('Skip it')] },
    { id: 'intern', when: 'pre', from: 'Local manufacturer', title: 'Summer internships', body: 'A local manufacturer offers summer internships to a few of your students.',
      options: [o('Send them', { hours: -10, train: 5, rep: 1 }), o('Keep them on the team')] },
    { id: 'firmware', when: 'season', need: 'robot', from: 'Programming lead', title: 'Firmware update', body: 'A new control hub firmware just dropped. It fixes bugs but could break things.',
      options: [o('Update now', { hours: -3 }, { p: 0.75, win: { fx: { rel: 3 }, text: 'Smooth update and fewer disconnects.' }, lose: { fx: { rel: -6 }, text: 'The update broke the IMU code.' } }), o('Wait until after the next event')] },
    { id: 'merch', when: 'any', from: 'Students', title: 'Team merch store', body: 'A student designed stickers and hoodies and wants to sell them.',
      options: [o('Open the store', { money: -150 }, { p: 0.6, win: { fx: { money: 450, rep: 1 }, text: 'Sold out: {amount} back.' }, lose: { fx: { money: 60 }, text: 'Slow sales. {amount} back and a box of hoodies.' } }), o('Not now')] },
    { id: 'discord', when: 'season', from: 'The FTC Discord', title: '"Is this even legal?"', body: 'Someone posted a blurry photo of your robot on the FTC Discord asking if it is legal. 63 replies so far. Nobody in the thread has opened the game manual.',
      options: [o('Post a calm reply with the rule numbers', { hours: -2, rep: 1, outreach: 2 }), o('Reply with a meme', {}, { p: 0.5, win: { fx: { morale: 7, rep: 1 }, text: 'The meme got 200 reactions. The team is now briefly Discord famous.' }, lose: { fx: { rep: -1, morale: 3 }, text: 'A moderator deleted it. The students maintain it was worth it.' } }), o('Close the tab and go build', { morale: 2 })] },
    // Sent once at kickoff, never rolled at random.
    { id: 'ri30h', when: 'kickoff', from: 'Robot in 30 Hours', title: 'Robot in 30 Hours',
      body: 'Every kickoff, a handful of veteran teams lock themselves in their shops and build a full robot for the new game in 30 hours, then post the videos and CAD for everyone. Their builds go up this weekend. You could also try the challenge yourselves.',
      options: [o('Watch the builds together and take notes', { hours: -4, work: { drive: 0.1, intake: 0.1, scorer: 0.1, endgame: 0.1, software: 0.1 } }, null, 'The team paused the videos every ten seconds and came away with a whiteboard full of ideas. Every subsystem goes a bit quicker this season.'),
        o('Run our own 30-hour build weekend', { money: -120, morale: -6, hours: 18, rep: 2, practice: 4 }, null, 'Pizza boxes, a cot in the hallway and a robot that drove by Sunday night. Exhausted, proud, and with extra hours on the board this week.'),
        o('Skip it and stick to our own plan')] },
  ];
  /* ---- Happenings: things that just happen, with no decision. Picked at random on
     some turns. Same fx keys as the inbox, plus skillUp (one student, one skill). ---- */
  D.HAPPENINGS = [
    { id: 'alumfund', when: 'any', need: 'alumni', title: 'Alumni fund drive', body: 'A group of alumni organised a fund drive for the team they came up through.', fx: { money: 600, morale: 3 } },
    { id: 'frcdonation', when: 'any', title: 'A box from FRC 2147', body: 'An FRC team, 2147, cleared out their storage room and dropped off a box of spare motors, extrusion and hardware they had no use for.', fx: { parts: { motor: 2, structure: 4, hardware: 6 }, morale: 3 } },
    { id: 'pitneighbours', when: 'season', need: 'robot', title: 'Good pit neighbours', body: 'At the last event your pit neighbours, team 23511, saw {student} hunting for a spare servo and handed one over without being asked. Gracious professionalism in action.', fx: { parts: { servo: 1 }, morale: 5 } },
    { id: 'viral', when: 'any', title: 'Video goes viral', body: 'A clip of the robot went viral overnight.', fx: { rep: 2, outreach: 4 } },
    { id: 'donation', when: 'any', title: 'Anonymous donation', body: 'An anonymous donor sent the team a cheque.', fx: { money: 400 } },
    { id: 'power', when: 'any', title: 'Power outage', body: 'A storm knocked out power at the school for two days.', fx: { hours: -12 } },
    { id: 'eureka', when: 'any', title: 'A breakthrough', body: '{student} had a breakthrough and is suddenly much better at {skill}.', fx: { skillUp: 8 } },
    { id: 'sick', when: 'season', title: 'Out sick', body: 'A few students are out sick this week.', fx: { hours: -8, morale: -2 } },
    { id: 'rush', when: 'season', title: 'Rush shipping', body: 'A parts order went missing and had to be re-sent overnight.', fx: { money: -70 } },
    { id: 'bonus', when: 'any', need: 'sponsor', title: 'Sponsor bonus', body: '{sponsor} had a great quarter and sent an extra contribution.', fx: { money: 350 } },
    { id: 'alumni', when: 'any', title: 'Alumni visit', body: 'Former team members visited and spent an evening teaching.', fx: { morale: 5, train: 2 } },
    { id: 'gremlin', when: 'season', need: 'robot', title: 'Gremlins', body: 'An intermittent wiring fault is causing random brownouts.', fx: { rel: -5 } },
    { id: 'feature', when: 'any', title: 'Newspaper feature', body: 'The local paper ran a story on the team without even asking.', fx: { rep: 1 } },
    { id: 'pizza', when: 'any', title: 'Free pizza', body: 'A pizzeria dropped off dinner for a build night.', fx: { morale: 4 } },
    { id: 'snow', when: 'season', title: 'Snow day', body: 'School is closed for snow.', fx: { hours: -14 } },
    { id: 'found', when: 'any', title: 'Hidden stash', body: 'Cleaning the workshop turned up a box of forgotten parts.', fx: { parts: { hardware: 4, structure: 2 } } },
    { id: 'stolen', when: 'any', title: 'Missing tools', body: 'Some tools went missing from the workshop and had to be replaced.', fx: { money: -120 } },
    { id: 'drama', when: 'any', title: 'Team drama', body: 'A falling-out between two students has the whole team on edge.', fx: { morale: -6 } },
    { id: 'discordhelp', when: 'any', skill: 'soft', title: 'A Discord legend', body: 'A stranger on the FTC Discord stayed up until 2 a.m. helping {student} fix the autonomous. Nobody knows their real name. {student} is now much better at {skill}.', fx: { skillUp: 7 } },
    { id: 'insight', when: 'season', need: 'robot', title: 'Practice insight', body: 'The drive team found a faster cycle path while practising.', fx: { practice: 5 } },
  ];
  /* Starting situations. skill is added to every starting student's skills. */
  D.DIFFICULTY = {
    dynasty: { name: 'Powerhouse Dynasty', money: 10000, rep: 62, skill: 28, roster: 12, parts: 4, facilities: ['printer', 'field'], skills: ['cad', 'fab', 'vcs', 'paths', 'drills', 'brand'], veteran: true, desc: 'A decorated program with veterans, a field perimeter and sponsors who expect Worlds.' },
    easy: { name: 'Well-Funded Rookie', money: 5000, rep: 22, skill: 0, roster: 8, desc: 'A supportive school and a starter grant.' },
    normal: { name: 'Garage Team', money: 3000, rep: 15, skill: 0, roster: 8, desc: 'A kit of parts, a folding table and big plans.' },
    hard: { name: 'Shoestring', money: 1500, rep: 8, skill: 0, roster: 8, desc: 'Borrowed tools and no sponsors. Good luck.' },
  };

  /* ---- How good everyone else is: added to rival ratings (visitors at Worlds and Premier
     Events get the worlds figure), and how much faster (>1) they work out the season's best strategy. ---- */
  D.AI = {
    relaxed: { name: 'Relaxed', strength: -8, worlds: -5, read: 0.7, desc: 'Weaker rivals and quicker trips to Worlds.' },
    standard: { name: 'Standard', strength: 0, worlds: 0, read: 1, desc: 'A field like the real thing.' },
    tough: { name: 'Tough', strength: 6, worlds: 3, read: 1.4, desc: 'Deeper fields and sharper strategy.' },
    brutal: { name: 'Brutal', strength: 12, worlds: 6, read: 2, desc: 'Everyone at your qualifier has been to Worlds.' },
  };

  D.GOALS = [
    { id: 'playoffsQ', text: 'Be part of a playoff alliance at a Qualifier or League Tournament', grant: 800 },
    { id: 'qualRegional', text: 'Qualify for the Regional Championship', grant: 1500 },
    { id: 'qualWorlds', text: 'Qualify for the World Championship', grant: 3000 },
    { id: 'playoffsW', text: 'Reach the playoffs at the World Championship', grant: 5000 },
    { id: 'honourW', text: 'Win your division or a judged award at the World Championship', grant: 8000 },
  ];
  /* Reputation fades: each new season it loses this share of what is above the floor,
     and gains get harder near the top (soft: how much a gain shrinks at 100). Missing a
     top-tier goal costs more. */
  D.REP = { fade: 0.25, floor: 20, soft: 0.6, missTop: -6, outreachCap: 10 };

  D.FIRST = ['Ava', 'Liam', 'Maya', 'Noah', 'Zoe', 'Eli', 'Priya', 'Mateo', 'Nora', 'Kai', 'Sofia', 'Jalen', 'Mei', 'Omar', 'Ruby', 'Diego', 'Hana', 'Theo', 'Amara', 'Lucas', 'Isla', 'Arjun', 'Chloe', 'Malik', 'Elena', 'Finn', 'Yuki', 'Sam', 'Leila', 'Owen', 'Tessa', 'Ravi', 'Jade', 'Marco', 'Ines', 'Caleb', 'Nia', 'Hugo', 'Anika', 'Jonah'];
  D.LAST = ['Nguyen', 'Garcia', 'Patel', 'Kim', 'Okafor', 'Rossi', 'Chen', 'Walker', 'Silva', 'Haddad', 'Novak', 'Reyes', 'Tanaka', 'Brooks', 'Larsen', 'Singh', 'Moreau', 'Diaz', 'Cohen', 'Ward', 'Ito', 'Mensah', 'Fischer', 'Lopez', 'Park', 'Bauer', 'Khan', 'Murphy', 'Sato', 'Rivera'];
  D.TEAM_A = ['Iron', 'Quantum', 'Rogue', 'Cyber', 'Turbo', 'Solar', 'Midnight', 'Atomic', 'Electric', 'Rusty', 'Golden', 'Neon', 'Static', 'Lunar', 'Wired', 'Brass', 'Hyper', 'Crimson', 'Galactic', 'Clockwork', 'Voltage', 'Titanium', 'Rapid', 'Phantom'];
  D.TEAM_B = ['Gears', 'Owls', 'Circuits', 'Mechanics', 'Hawks', 'Robotics', 'Bolts', 'Wolves', 'Sprockets', 'Engineers', 'Foxes', 'Servos', 'Knights', 'Comets', 'Tigers', 'Makers', 'Dragons', 'Pistons', 'Ravens', 'Rockets', 'Otters', 'Vectors', 'Lynx', 'Titans'];
  D.SPONSORS = ['Harbor Machine Works', 'Lakeside Credit Union', 'Pine Street Hardware', 'Northgate Dental', 'Vertex Aerospace', 'Blue Heron Software', 'Summit Fasteners', 'Rotary Club', 'Kestrel Engineering', 'Maple Valley Auto', 'Cascade Power Co-op', 'Brightline Plastics', 'Old Mill Pizza', 'Granite Bank', 'Orchard Family Fund', 'Delta Precision Tooling', 'Foxglove Labs', 'Riverbend Realty'];
  D.MENTOR_AREAS = { mech: 'Mechanical', soft: 'Programming', drive: 'Drive Coach', biz: 'Business & Outreach' };
  /* ---- Home regions the player can compete in. These profiles are for gameplay
     balance. Field depth and Worlds spots follow each region's real-world
     reputation and size loosely; formats and numbers are simplified.
     format: qual or league. strength: added to rival ratings (field depth).
     worlds: teams the regional championship sends to Worlds. travel: event fee
     multiplier. sponsors: multiplier on sponsor offers. ---- */
  const rg = (id, name, format, strength, worlds, travel, sponsors, desc) => ({ id, name, format, strength, worlds, travel, sponsors, desc });
  D.HOME_REGIONS = [
    rg('texas', 'Texas', 'qual', 7, 8, 1.3, 1.15, 'One of the biggest and deepest regions anywhere. Lots of Worlds spots, lots of elite teams, and long drives between events.'),
    rg('california', 'California', 'qual', 6, 6, 1.2, 1.3, 'Several strong sub-regions and tech-industry sponsors, at California prices.'),
    rg('washington', 'Washington', 'league', 5, 5, 1.0, 1.1, 'A league region with a deep, competitive field and plenty of Worlds regulars. League nights are where the work gets tested.'),
    rg('michigan', 'Michigan', 'league', 1, 4, 0.9, 1.0, 'Leagues and qualifiers side by side, with short trips. Michigan is FRC country, so the FTC field is mid-sized.'),
    rg('newyork', 'New York', 'league', 0, 4, 1.0, 1.2, 'League meets in a busy region with well-off sponsors.'),
    rg('ontario', 'Ontario', 'league', -1, 3, 1.1, 0.95, 'League play spread over a big province.'),
    rg('minnesota', 'Minnesota', 'league', -2, 3, 0.9, 0.95, 'Friendly regional leagues across the state, a gentler field and few Worlds spots.'),
    rg('romania', 'Romania', 'qual', 9, 4, 0.8, 0.8, 'Arguably the toughest field in the world, with a habit of winning Worlds. Cheap to compete in, few spots.'),
    rg('netherlands', 'Netherlands', 'qual', -4, 3, 0.8, 0.95, 'A small, close-knit region. Short trains to every event.'),
    rg('australia', 'Australia', 'qual', -4, 5, 1.4, 0.9, 'A young, fast-growing region with a gentler field and a generous share of Worlds spots, but every trip is long, Worlds most of all.'),
  ];
  D.homeRegion = (id) => D.HOME_REGIONS.find((r) => r.id === id);
  D.REGIONS = ['Texas', 'Ontario', 'Michigan', 'California', 'Romania', 'Netherlands', 'Washington', 'New York', 'Australia', 'Minnesota', 'India', 'Israel', 'Georgia', 'Brazil', 'Colorado', 'Korea'];
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
