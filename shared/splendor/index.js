'use strict';

// The two independently selectable views share one deal, ruleset and settings key.
module.exports = {
  id: 'splendor',
  engine: require('./engine'),
  publicDir: require('node:path').join(__dirname, 'public'),
  base: '/games/splendor',
  styles: ['style.css']
};
