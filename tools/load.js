/* Loads the game's scripts into Node, in the order index.html lists them, leaving out
   the ones that need a browser page. Returns the FTC namespace.
   Usage: const G = require('./load.js')(); */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
// Scripts that draw or wire up the page: not needed (and not loadable) in Node.
const BROWSER_ONLY = /^js\/(ui\.js|ui\/|matchview\.js)/;

module.exports = function load() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]).filter((f) => !BROWSER_ONLY.test(f));
  files.forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }));
  return globalThis.FTC;
};
