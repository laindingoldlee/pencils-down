'use strict';
// Practice inventory. Keep component definitions separate from the turn engine.
// Counts and examples come from the three supplied booklets. The remaining
// slots use practice designs until the group supplies its printed components.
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
const leaders = [
  // ID, name, passive rule, signet ability, Ix only.
  ['paul','Paul Atreides','Privately see the top card of your deck.','draw'],
  ['beast','Glossu Rabban','Start with 1 spice and 1 Solari.','muster'],
  ['earl','Earl Memnon Thorvald','Take 3 spice when you join the High Council.','influence'],
  ['ilban','Count Ilban Richese','Draw when paying Solari to visit a space.','solari'],
  ['ariana','Countess Ariana Thorvald','Draw when harvesting, taking 1 less spice.','water'],
  ['leto','Duke Leto Atreides','Landsraad spaces cost 1 less Solari.','politics'],
  ['helena','Helena Richese','Ignore enemy agents on city and Landsraad spaces.','draw'],
  ['baron','Baron Harkonnen','Secretly choose two factions. Deploy 4+ troops in one turn to gain both influences once.','scheme'],
  ['rhombur','Prince Rhombur Vernius','Dreadnoughts provide 4 strength each.','bargain',true],
  ['hundro','Viscount Hundro Moritani','Begin with an extra intrigue.','passage',true],
  ['tessia','Tessia Vernius','Gain an intrigue the first time you form an alliance.','influence',true],
  ['ilesa','Ilesa Ecaz','First single-icon card sent each round gives 1 spice.','draw',true],
  ['yuna','Princess Yuna Moritani','Each time you gain Solari on your turn, gain 1 extra.','troop:2',true],
  ['armand','Archduke Armand Ecaz','Reveal with two or more non-faction agents for 1 persuasion.','spice',true]
].map(([id,name,passive,ring,ix=false])=>({id,name,passive,ring,ix}));
const cards = {};
function card(id,name,icons,agent,reveal,cost=0,extra={}) {
  cards[id]={name,icons:[...icons].map(Number),agent,reveal,cost,...extra};
}
card('argument','Convincing Argument','','','persuasion:2');
card('dagger','Dagger','4','','sword');
card('diplomacy','Diplomacy','0123','','persuasion');
card('dune','Dune, the Desert Planet','6','','persuasion');
card('experiment','Experimentation','6','research','persuasion specimen');
card('control','Control the Spice','6','spice','persuasion spice');
card('recon','Reconnaissance','5','','persuasion');
card('seek','Seek Allies','0123','consume','');
card('ring','Signet Ring','456','ring','persuasion');
card('liaison','Arrakis Liaison','45','','persuasion:2',2);
card('flow','The Spice Must Flow','','','spice',9,{acquire:'vp'});
card('fold','Foldspace','0123456','draw consume','');
card('initiate','Bene Gesserit Initiate','456','draw','persuasion',3);
card('doctor','Dr. Yueh','5','draw','persuasion',1);
card('truth','Piter De Vries','45','intrigue','persuasion:3 sword',5);
card('smuggler','Spice Smugglers','5','smuggle','persuasion sword',2);
card('soldier','Gurney Halleck','5','troop:2 draw','persuasion:2 musterPaid',6);
card('duncan','Duncan Idaho','5','waterTrade','persuasion sword:2',4);
card('power','Power Play','0123','double','persuasion:2',5);
card('corsair','Basin Corsairs','56','troop spice','sword:3',4);
card('guard','Palace Watch','04','troop:2','persuasion:2 sword',4);
card('sage','Council Archivist','24','trash','persuasion:3',4);
card('warden','Cistern Warden','35','water','persuasion sword:2',3);
card('route','Transit Permit','16','solari:2','persuasion:2',3);
card('envoy','Desert Envoy','013','intrigue troop','persuasion:3 sword',6);
card('mentor','House Tutor','0245','draw:2','persuasion:3',7,{acquire:'intrigue'});
card('convoy','Twilight Caravan','56','spice:2','persuasion:2 solari',4);
card('augur','The Augur','023','draw influence','persuasion:4',8,{acquire:'water'});
const basePool=Object.keys(cards).slice(12);
card('delegate','CHOAM Delegate','6','solari','persuasion:2',3,{infiltrate:[6]});
card('admin','Guild Chief Administrator','14','admin','persuasion:2',4);
card('esmar','Esmar Tuek','6','freight','spice:2 solari:2',5,{unload:true});
card('probe','Guild Probe','15','freight','persuasion:2',4);
card('vanguard','Ixian Vanguard','45','ship','sword:3',6);
card('factor','Patent Broker','46','tech:1','persuasion:2 solari',4);
card('stowaway','Stowaway','5','draw','persuasion sword',3,{infiltrate:[5]});
card('drone','Courier Drone','456','negotiator','persuasion solari',2,{unload:true});
card('cargo','Heavy Cargo','16','freight freight','persuasion:3',7);
const ixPool=Object.keys(cards).slice(12+basePool.length);
card('corrino','Corrino Genes','05','ifGrafted','persuasion:2',3);
card('tanks','From the Tanks','56','troop:2','persuasion specimen',4);
card('geneticist','Field Geneticist','56','research','persuasion:2',3);
card('biopsy','Sample Collector','245','specimen','persuasion specimen',2);
card('lineage','Hidden Lineage','23','beetle','persuasion:2 sword',5);
card('culture','Tissue Culture','45','specimen:2','persuasion research',4);
card('clone','Engineered Cadre','35','troop:2 specimen','persuasion:2 sword:2',5);
card('lens','Crystal Lens','246','research research','persuasion:3',6);
const immPool=Object.keys(cards).slice(12+basePool.length+ixPool.length);
card('ghola','Ghola','5','copy','persuasion sword',3,{graft:true});
card('reflex','Unnatural Reflexes','6','reflex','sword:2',2,{graft:true});
card('chairdog','Chairdog','4','returnMate','persuasion:2',2,{graft:true});
card('farmer','Slig Farmer','4','solari:2 beetle','persuasion:2',2);
card('splice','Neural Splice','2','research','persuasion:2',2,{graft:true});
card('sentry','Second Guard','5','troop','sword:2',1,{graft:true});
card('eye','Borrowed Eyes','1','intrigue','persuasion sword',2,{graft:true});
card('husk','Tissue Bank','6','specimen','persuasion',1);
card('twin','Perfect Twin','03','beetle','persuasion:2 sword',3,{graft:true});
const tleilaxPool=Object.keys(cards).slice(12+basePool.length+ixPool.length+immPool.length);
const intrigues=[
  ['Ambush','combat','sword:4'],['Last Stand','combat','sword:3'],
  ['Blade Feint','combat','sword:2'],['Bribery','plot','bribe'],
  ['Windfall','plot','solari:2'],['Sealed Orders','plot','troop:2'],
  ['Cistern Key','plot','water'],['Hidden Cache','plot','spice:2'],
  ['Charisma','plot','persuasion:2'],['Old Debts','end','wealthVP'],
  ['Freight Charter','plot','freight','ix'],['Ixian Relay','plot','negotiator','ix'],
  ['Gunship Escort','combat','sword:3','ix'],['New Discovery','plot','research','imm'],
  ['Spare Parts','plot','specimen','imm'],['Vicious Talents','combat','talents','imm']
].map(([name,when,effect,set='base'])=>({name,when,effect,set}));
const tech=[
  // Acquire once, active once per round, persistent ability
  ['Spaceport',5,'draw:2','','May top-deck purchases'],
  ['Disposal Facility',3,'trash','trash'],
  ['Restricted Ordnance',4,'troop','','+1 strength per dreadnought'],
  ['Chaumurky',4,'intrigue','','Wins VP ties'],
  ['Sand Skimmers',3,'spice','solari'],['Cistern Pumps',4,'water','water'],
  ['Polar Relay',5,'freight','freight'],['Ore Refinery',4,'','spice'],
  ['Recruiting Office',3,'troop','troop'],['Orbital Docks',6,'ship','negotiator'],
  ['Tactical Array',5,'intrigue','sword:2'],['Cargo Bay',2,'solari:2',''],
  ['Deep Sensors',5,'spice:2','persuasion'],['Council Transmitter',5,'influence','persuasion'],
  ['Navigation Core',6,'vp',''],['Patent Office',3,'negotiator','negotiator'],
  ['Survey Optics',3,'draw','sword'],['Solar Foundry',6,'troop:2','solari:2']
].map(([name,cost,gain,active,passive])=>({name,cost,gain,active,passive}));
const conflicts=[
  [1,'Desert patrol','water intrigue','solari:2','solari'],
  [1,'Supply drop','spice:2 solari','spice','solari'],
  [1,'Frontier levy','solari:4','solari:2','solari'],
  [1,'Observation post','intrigue:2','intrigue','solari'],
  [2,'Siege of Arrakeen','vp','solari:4','solari:2','Arrakeen'],
  [2,'Siege of Carthag','vp','intrigue spice','spice','Carthag'],
  [2,'Basin campaign','vp','spice:3','spice','Imperial Basin'],
  [2,'Desert uprising','vp intrigue','water spice','water'],
  [2,'Palace intrigue','vp solari:2','intrigue:2','intrigue'],
  [2,'Trade blockade','spice:5','spice:3','spice'],
  [2,'Escarpment','vp water','water:2','water'],
  [2,'Caravan raid','vp spice','solari:4','spice'],
  [2,'Under cover','vp intrigue','intrigue spice','solari:2'],
  [2,'Imperial bounty','vp solari:3','solari:4','solari:2'],
  [3,'Battle for Arrakeen','vp:2','vp','spice:2','Arrakeen'],
  [3,'Battle for Carthag','vp:2','vp','intrigue','Carthag'],
  [3,'Battle for the Basin','vp:2','vp','solari:3','Imperial Basin'],
  [3,'Last alliance','vp:2 spice','vp','spice:3'],
  [1,'Ixian outpost','troop:2 spice','troop:2','troop',null,true],
  [1,'Broken convoy','spice:3','solari:3','solari',null,true],
  [2,'Dockyard battle','vp troop:2','spice:2','troop',null,true],
  [3,'War of machines','vp:2','vp','troop:3',null,true]
].map(([tier,name,a,b,c,flag,ix])=>({tier,name,rewards:[a,b,c],flag,ix}));
module.exports={groups,flags,board,research,leaders,cards,basePool,ixPool,immPool,tleilaxPool,intrigues,tech,conflicts};
