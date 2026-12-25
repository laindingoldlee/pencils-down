'use strict';

module.exports = {
  id: "pencils",
  name: "Pencils Down",
  players: "2–12 players",
  blurb: "One letter, a handful of categories, one minute. Fill every box and shout stop.",
  icon: "<path d=\"M4 20l4.2-1L19.5 7.7a2.1 2.1 0 0 0-3-3L5.2 15.8z\"/><path d=\"M14.5 6.5l3 3\"/>",
  hue: 42,
  order: 0,
  base: '/pencils-down',
  page: require('./engine'),
  entry: 'index.html',
  styles: [],
  instructions: 'Starting it takes everyone in the room to Pencils Down. The host sets the rounds, time, categories and letters there, then starts the game. When you’re done, use “Back to the party room”.',
  routes(router, { publicDir }) {
    router.get(/^\/[A-Za-z]{4}\/?$/, (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: publicDir });
    });
  },
};
