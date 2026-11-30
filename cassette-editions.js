// Manufacturing families share tooling; paper stock and the amount of tape vary by copy.
const families={
  studio:{style:'studio',stock:'#e8c452',ink:'#22251e',accent:'#8b5a22',body:'#282a29',hub:'#ddd5b9'},
  ruled: {style:'ruled', stock:'#ece7d9',ink:'#242526',accent:'#6b6760',body:'#292a28',hub:'#aaa9a0'},
  hifi:  {style:'hifi',  stock:'#f0e9df',ink:'#3e3237',accent:'#ce6184',body:'#242726',hub:'#e3e0d4'},
  smoke: {style:'smoke', stock:'#deded7',ink:'#292c31',accent:'#999b95',body:'#777e82',hub:'#e0e3dd'},
  data:  {style:'data',  stock:'#22262a',ink:'#ecebe4',accent:'#b3b9b7',body:'#181a1c',hub:'#c4c2b8'},
  arc:   {style:'arc',   stock:'#f0efea',ink:'#20242f',accent:'#485794',body:'#26272b',hub:'#d4d4ce'}
};
const sequence=['studio','ruled','hifi','smoke','data','ruled','arc','smoke','hifi','data','studio',
  'ruled','arc','hifi','data','studio','smoke','ruled','data','hifi','smoke','arc','ruled'];
// Stable placements: one tape from each mold family is shelved B-side up.
const sideB=new Set([3,5,8,13,16,23]);
const copies=sequence.map((style,i)=>({...families[style],side:sideB.has(i+1)?'B':'A',
  winding:[.18,.50,.82][(i+Math.floor(i/3))%3]}));
export function cassetteEdition(index){return copies[index%copies.length];}
