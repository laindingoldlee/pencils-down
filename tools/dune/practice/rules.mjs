// The server's CommonJS modules run in this private module scope, unchanged.
// Match identifiers and random draws come from this browser's native RNG.
const registry = new Map();
function register(id, factory) {
  const module = {exports:{}};
  factory(module, key=>{
    if (!registry.has(key)) throw Error('Missing rules dependency '+key);
    return registry.get(key);
  });
  registry.set(id,module.exports);
}
registry.set('node:crypto',{
  randomUUID:()=>crypto.randomUUID(),
  randomInt(min,max) {
    if (max===undefined) { max=min; min=0; }
    const size=max-min;
    if (!Number.isSafeInteger(size) || size<1) throw RangeError('Invalid draw');
    const range=4294967296, threshold=range-range%size;
    let value;
    do { value=crypto.getRandomValues(new Uint32Array(1))[0]; } while(value>=threshold);
    return min+value%size;
  }
});
registry.set('../../tools/dune/Dune-Imperium-Inventory.json',/*inventory*/);
/*modules*/
export default registry.get('./engine');
