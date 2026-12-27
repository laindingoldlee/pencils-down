// Keep entry IDs available to the network and the session loader. Only the
// shelf groups two presentations of the same rules into a single game.
export function shelfEntries(games) {
  const classic=games.find(g=>g.id==='splendor');
  const room=games.find(g=>g.id==='splendor3d');
  if(!classic||!room||classic.engine!==room.engine)return [...games];
  return games.filter(g=>g!==room).map(g=>g===classic
    ? {...g,variations:[room,classic],blurb:'Collect gems and attract nobles. Play at the 3D table or use the classic view with the same expansions.'}
    : g);
}

// Original cut-paper vignettes live with the foyer. The lobby does not have
// to preload game clients, card faces or 3D scenes to show the library.
const art={
  dune:`<circle cx="138" cy="38" r="29" fill="currentColor" opacity=".94"/>
    <circle cx="138" cy="38" r="35" fill="none" stroke="currentColor" opacity=".48"/>
    <path fill="currentColor" opacity=".43" d="M0 70Q49 67 78 46T156 61L220 44V122H0Z"/>
    <path fill="#965038" d="M0 85Q65 71 98 64T146 55T220 43V122H0Z"/>
    <path fill="#f5b768" d="M29 110Q107 83 153 59Q134 85 220 77V121H0Z"/>
    <path fill="#623d33" d="M0 104Q70 70 114 77T220 89V122H0Z"/>
    <g fill="none" stroke="#efba7e" opacity=".74"><path d="M18 110Q93 75 134 90T223 96M32 115Q88 85 132 97T224 104M51 117Q95 93 130 105T214 110"/></g>
    <path d="m56 24 28 6 16-11-12 14 19 8-24-6-9 9 4-11z" fill="#ffe499"/>`,
  dewan:`<circle cx="112" cy="32" r="20" fill="#ffeebc"/>
    <path d="M0 78 39 47 64 60 117 11 135 37 148 26 220 80V122H0Z" fill="#65afa5"/>
    <path d="M74 50 117 11 135 37 118 26 105 44 102 34ZM135 37 148 26 176 47 152 37 148 42 146 35Z" fill="#cff5e5"/>
    <path d="M0 89 61 65 100 78 155 41 220 69V122H0Z" fill="#316a67"/>
    <path d="M0 88Q55 110 110 86T220 70V122H0Z" fill="#204445"/>
    <path d="M111 85q17 5-6 11t-16 24h44q-43-10-11-19t-11-16Z" fill="#87d8bf"/>
    <path d="m133 92 23-34 22 34h-12l-10-16-9 16zm15-42 8 8 6-9" fill="#fbd597" stroke="#fbd597" stroke-width="2"/>
    <path d="m186 34-12 27h7l-11 16h10l-12 17h40l-11-17h8l-12-16h6zM65 41 50 68h9L42 91h44L69 68h9Z" fill="#142f32"/>`,
  abraca:`<circle cx="134" cy="48" r="34" fill="none" stroke="currentColor" opacity=".54"/>
    <path d="M136 14a34 34 0 1 0 30 50 30 30 0 0 1-30-50" fill="#ffe4b1"/>
    <path d="m180 11 2 10 8 2-8 2-2 9-3-9-9-2 9-3ZM143 34l5 10 12 2-12 4-5 11-4-11-12-4 12-2ZM73 29l3 6 6 2-6 2-3 6-2-6-7-2 7-2Z" fill="currentColor"/>
    <path d="M0 88Q55 72 102 87T220 74V121H0Z" fill="#392942"/>
    <path d="M165 99h-48l23-22 5-12 3 10 16-23 4 11-3 7 16 23z" fill="#745289"/>
    <path d="M0 103q108-37 220-1v20H0Z" fill="#1d2138"/>
    <path d="m87 100 24-28-2-8 6-2 8-21 3 22 9 9-9 3 14 25Z" fill="#241e35"/>
    <path d="M119 80h5v9h-5zm32 4h7v7h-7z" fill="#ffc576"/>`,
  fifth:`<g fill="none" stroke="currentColor" transform="translate(137 60) rotate(-25)">
    <circle r="49" opacity=".45"/><circle r="42"/><circle r="32" opacity=".55"/>
    <path d="M0-59V59M-58 0H58M-36-36 36 36M36-36-36 36" opacity=".44"/>
    <ellipse rx="54" ry="16"/><ellipse rx="17" ry="48"/>
    <path d="M0-31 8-9 27-10 11 3 19 23 0 11-21 23-14 2-29-11-8-9Z" fill="#df9875"/>
    <circle r="5" fill="currentColor"/><circle cx="41" r="5" fill="#eff5c4"/><circle cy="-43" r="7" fill="#86b5de"/>
    </g>`,
  splendor:`<g transform="translate(60 9)" stroke="currentColor" stroke-linejoin="round">
    <path d="M10 68 55 45 95 55 46 85Z" fill="#996442"/>
    <path d="m79 22 29-3 19 24-17 34-40 3-19-31Z" fill="#2f776c"/>
    <path d="m79 22 14 49 15-52 3 21 16 3-34 28-42-22 35-9 25 0-1 37-17-6-23 9 16-40" fill="#7fd2af" fill-opacity=".52"/>
    <path d="m8 52 28-23 22 4 21 36-24 24-42-7Z" fill="#92435b"/>
    <path d="M8 52 55 93 36 29M13 86l45-53-7 30 28 6-43-40-13 28 28 6 4 30Z" fill="#ec887b" fill-opacity=".52"/>
    <path d="m26 9 2 9 11 2-11 2-2 9-3-9-11-2 11-2Z" fill="currentColor"/></g>`
};
export function panorama(id){
  return art[id]?'<svg class="bayPrint" viewBox="0 0 220 120" aria-hidden="true">'+art[id]+'</svg>':'';
}
