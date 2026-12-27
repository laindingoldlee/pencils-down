'use strict';
const groups = ['Emperor', 'Spacing Guild', 'Bene Gesserit', 'Fremen', 'Landsraad', 'City', 'Spice Trade'];
const flags = ['Imperial Basin', 'Arrakeen', 'Carthag'];
const spaces = [
  // Name, access icon, cost, effects, combat, expansion filter.
  ['Conspire',0,'spice:4','solari:5 troop:2 intrigue'],
  ['Wealth',0,'','solari:2'],
  ['Heighliner',1,'spice:6','troop:5 water:2',true],
  ['Foldspace',1,'','fold'],
  ['Selective Breeding',2,'spice:2','breed'],
  ['Secrets',2,'','intrigue steal'],
  ['Hardy Warriors',3,'water','troop:2',true],
  ['Stillsuits',3,'','water',true],
  ['High Council',4,'solari:5','council'],
  ['Mentat',4,'solari:2','draw mentat'],
  ['Swordmaster',4,'solari:8','master'],
  ['Hall of Oratory',4,'','troop speech',false,'base'],
  ['Rally Troops',4,'solari:4','troop:4',false,'base'],
  ['Tech Negotiation',4,'','negotiate speech',false,'ix'],
  ['Dreadnought',4,'solari:3','ship tech:0',false,'ix'],
  ['Arrakeen',5,'','troop draw',true],
  ['Carthag',5,'','troop intrigue',true],
  ['Sietch Tabr',5,'','troop water',true],
  ['Research Station',5,'water:2','draw:3',true],
  ['The Great Flat',6,'water:2','harvest:3',true],
  ['Hagga Basin',6,'water','harvest:2',true],
  ['Imperial Basin',6,'','harvest',true],
  ['Sell Melange',6,'spice:2','sell',false,'base'],
  ['Secure Contract',6,'','solari:3',false,'base'],
  ['Smuggling',6,'','solari freight',false,'ix'],
  ['Interstellar Shipping',6,'','freight freight',false,'ix']
];
function board(opts) {
  return spaces.filter(s=>!s[5] || s[5]===(opts.ix?'ix':'base'))
    .map(([name,group,cost,effect,combat=false])=>({
      name,group,cost,combat,effect:name==='Research Station' && opts.imm?'draw:2 research':effect
    }));
}
// Row indices are doubled coordinates. The next node must share a right edge.
const research = [
  {0:''},{0:'specimen'},
  {'-1':'specimen',1:'beetle'},
  {'-2':'research',0:'trash specimen',2:'beetle specimen'},
  {'-1':'beetle',1:'specimen',3:'research'},
  {'-2':'research',0:'specimen',2:'solari'},
  {'-1':'spice',1:'beetle',3:'influence'},
  {'-2':'beetle',0:'exchange',2:'trash specimen'},
  {'-1':'spice:2',1:'beetle',3:'invest'}
];

const inventory = require('../../tools/dune/Dune-Imperium-Inventory.json').items.filter(x=>x.deck!=='hagal');
const printed = new Map(inventory.map(item=>[item.id,item]));
const definitions = new Map();
const cards = {}, leaders = [], conflicts = [], tech = [], intrigues = [];
function register(printId, allowed, data) {
  const item=printed.get(printId);
  if(!item || !allowed.includes(item.deck) || definitions.has(printId))
    throw new Error('Invalid or duplicate printed definition: '+printId);
  const {title,deck,set,copies,tier,perPlayer}=item;
  const rule={printId,name:title,deck,set,copies,tier,perPlayer,ix:set==='ix',...data};
  definitions.set(printId,rule);
  return rule;
}
require('./printed')({
  card(printId,id,cost,access,agent,reveal,factions='',acquire='',flags={}) {
    if(Object.hasOwn(cards,id))throw new Error('Duplicate card key: '+id);
    cards[id]=register(printId,['imperium','starter','reserve','tleilax'],{
      id,cost,icons:[...access].map(Number),agent,reveal,affiliations:[...factions].map(Number),acquire,...flags
    });
  },
  conflict(printId,rewards,flag){conflicts.push(register(printId,['conflict'],{rewards,flag}));},
  leader(printId,id,ring,passive){leaders.push(register(printId,['leader'],{id,ring,passive}));},
  tile(printId,cost,gain,active,passive){tech.push(register(printId,['tech'],{cost,gain,active,passive}));},
  intrigue(printId,windows){
    intrigues.push(register(printId,['intrigue'],{windows,when:Object.keys(windows).join(' / '),effect:Object.values(windows).join(' / ')}));
  }
});
for(const id of printed.keys())if(!definitions.has(id))throw new Error('Missing rules for '+id);

function composition(opts) {
  const enabled=x=>x.set==='base' || (x.set==='ix'?opts.ix:opts.imm);
  const copies=(n,x)=>Array(n).fill(x);
  const pile=deck=>Object.values(cards).filter(c=>c.deck===deck && enabled(c))
    .flatMap(c=>copies(c.copies,c.id));
  const starter=Object.values(cards).filter(c=>c.deck==='starter' && c.set==='base')
    .flatMap(c=>copies(c.perPlayer,c.id));
  if(opts.imm)starter.forEach((id,i)=>{if(id==='dune')starter[i]='experiment';});
  const discard=[];
  if(opts.ix && opts.variant==='epic') {
    if(opts.imm)discard.push('control');
    else starter[starter.indexOf('dune')]='control';
  }
  const reserve=Object.fromEntries(Object.values(cards).filter(c=>c.deck==='reserve' && !c.permanent)
    .map(c=>[c.id,c.copies]));
  return {starter,discard,reserve,imperium:pile('imperium'),tleilax:pile('tleilax'),
    plots:intrigues.filter(enabled).flatMap(c=>copies(c.copies,c)),tech:tech.filter(enabled),
    conflicts:conflicts.filter(enabled),leaders:leaders.filter(enabled)};
}
module.exports={groups,flags,board,research,leaders,cards,intrigues,tech,conflicts,definitions,composition};
