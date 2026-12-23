// Létrehozza a database.rules.json fájlt a config.js és a scoring.js alapján.
// Használat: node tools/gen-rules.js
const fs = require('fs');
const path = require('path');
const CONFIG = require('../config.js');
const Scoring = require('../scoring.js');

const n = CONFIG.options.length;
const slots = Array.from({ length: CONFIG.voters }, (_, i) => 's' + (i + 1));
const rankings = Scoring.allValidRankings(n);

const slotCheck = slots.map(s => `$slot === '${s}'`).join(' || ');
const rules = {
  rules: {
    '.read': false,
    '.write': false,
    votes: {
      '.read': true,
      $slot: {
        // Csak a megadott szavazati helyek, és csak üres helyre lehet írni:
        // felülírni és törölni nem lehet (a törlés a konzolból megy).
        '.write': `(${slotCheck}) && !data.exists() && newData.exists()`,
        '.validate': "newData.hasChildren(['r', 't'])",
        r: { '.validate': `newData.isString() && newData.val().matches(/^(${rankings.join('|')})$/)` },
        t: { '.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{16,64}$/)" },
        $other: { '.validate': false }
      }
    }
  }
};
const out = path.join(__dirname, '..', 'database.rules.json');
fs.writeFileSync(out, JSON.stringify(rules, null, 2) + '\n');
console.log(`database.rules.json kész: ${slots.length} szavazati hely, ${rankings.length} érvényes sorrend.`);
