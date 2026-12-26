// A slow GPU or failed model download must never prevent joining a room.
const world = document.getElementById('world');
let request, live, pending, still = false, failed = false, revision = 0;
export function setMotion(value) {
  still = value;
  live?.motion(still);
}
export function lookHome() { live?.center(); }
function fallback() {
  failed = true;
  live?.close();
  live = null;
  world.replaceChildren();
  delete world.dataset.live;
}
export function setRoom(state) {
  request = state;
  if (!request) {
    revision++;
    pending = null;
    live?.close();
    live = null;
    world.replaceChildren();
    delete world.dataset.live;
    return;
  }
  if (live) return live.players(request);
  if (pending || failed || navigator.connection?.saveData) return;
  const id = ++revision;
  pending = import('./gallery.mjs').then(async ({ createGallery }) => {
    if (id !== revision) return;
    const gallery = await createGallery(() => id === revision && fallback());
    if (id !== revision) { gallery.close(); return; }
    live = gallery;
    gallery.motion(still);
    gallery.players(request);
    gallery.open(world);
  }).catch(error => {
    if (revision === id) {
      console.warn('Using lightweight lobby', error);
      fallback();
    }
  });
}
