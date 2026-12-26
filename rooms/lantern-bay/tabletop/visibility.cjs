'use strict';
// Pass only opaque, public identifiers to the renderer. A hidden card's id may
// identify a slot but must never be a deck index or the name of the card.
const isSeat = n => Number.isInteger(n) && n >= 0;
function visible(item, viewer, {teams = [], now = Date.now()} = {}) {
  const owner = item.owner ?? item.seat;
  const self = isSeat(viewer) && viewer === owner;
  switch (item.visibility) {
    case 'public': return true;
    case 'private': return self;
    case 'team':
      return self || (isSeat(viewer) && isSeat(owner) && teams[owner] >= 0 && teams[viewer] === teams[owner]);
    case 'conditional': return item.revealed === true ||
      (isSeat(viewer) && Array.isArray(item.visibleTo) && item.visibleTo.includes(viewer));
    case 'temporary':
      return Number.isFinite(item.visibleUntil) && now < item.visibleUntil &&
        (item.visibleTo === undefined ||
          (isSeat(viewer) && Array.isArray(item.visibleTo) && item.visibleTo.includes(viewer)));
    case 'hiddenIdentity': return true;
    default: return false;
  }
}
const kinds = ['deck','card','token','die','tile','wheel','container','tracker','marker','pawn'];
const zones = ['hand','board','resources','purchases','deck','discard','objectives','score','abilities','dice','center'];
const scalar = x => ['string','boolean'].includes(typeof x) || Number.isFinite(x);
function project(items, viewer, context = {}) {
  const result = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !kinds.includes(item.kind) || !zones.includes(item.zone)) continue;
    const face = visible(item, viewer, context) && !item.back;
    if (!face && item.visibility !== 'faceDown' && item.back !== true && item.showBack !== true) continue;
    const anonymous = item.visibility === 'hiddenIdentity' || item.hiddenIdentity === true;
    const row = {id:item.id, kind:item.kind, seat:anonymous ? -1 : item.seat,
      zone:anonymous ? 'center' : item.zone, back:!face};
    if (face) {
      for (const key of ['value','title','color','angle','cue','rules','serial','from','material','effect','x','z','open','seconds','liftCm']) {
        if (scalar(item[key])) row[key] = item[key];
      }
    }
    result.push(row);
  }
  return result;
}
// Don't put temporary or private faces in history, including before expiry.
function filterBoard(view, seat, context) {
  if (!view || typeof view !== 'object' || Array.isArray(view)) throw Error('Missing game view');
  const board = {...view};
  if (board.components) {
    board.components = project(board.components, seat, context);
    if (board.componentActions) {
      const allowed = new Set(board.components.map(row=>row.id));
      board.componentActions = board.componentActions.filter(action=>allowed.has(action.component));
    }
  }
  if (!isSeat(seat)) delete board.componentActions;
  return board;
}
module.exports = { visible, project, filterBoard };
