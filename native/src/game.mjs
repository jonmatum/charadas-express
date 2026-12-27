export const TEAM_COLORS=['#FFCF71','#9F91FF','#6AE0B8','#FF9BAA','#73C8FF','#D8B8FF','#F7AE70','#80E0DB','#F3E58A','#A6C2FF','#FFB7D5','#B5E77F'];
export function shuffle(words,rng=Math.random){const array=[...words];for(let i=array.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[array[i],array[j]]=[array[j],array[i]]}return array}
export function makeTeams(names){return names.map((name,index)=>({id:'team-'+index,name:name.trim()||'Equipo '+(index+1),color:TEAM_COLORS[index%TEAM_COLORS.length],score:0,turns:0}))}
export function createMatch({mode='teams',names,rounds=3,duration=60,words,category='Mezcla'},rng=Math.random){
  const cards=[...new Set(words.map(word=>word.trim()).filter(Boolean))];
  if(cards.length<2||cards.some(word=>word.length>100))throw new Error('Agregá al menos dos tarjetas distintas, de máximo 100 caracteres cada una.');
  const selected=mode==='quick'?['Ronda rápida']:names;
  if(selected.length<1||selected.length>12||!Number.isInteger(rounds)||rounds<1||rounds>10||![30,45,60,90,120].includes(duration))throw new Error('Configuración inválida.');
  return {mode,teams:makeTeams(selected),rounds:mode==='quick'?1:rounds,duration,category,cards,remaining:shuffle(cards,rng),turnIndex:0,history:[],lastCard:null};
}
export function turnInfo(match){
  const finished=match.turnIndex>=match.teams.length*match.rounds;
  if(finished)return null;
  const teamIndex=match.turnIndex%match.teams.length;
  return {teamIndex,team:match.teams[teamIndex],round:Math.floor(match.turnIndex/match.teams.length)+1,total:match.rounds};
}
export function startTurn(match,rng=Math.random){
  const turn=turnInfo(match);
  if(!turn)return null;
  // Exhaust the shared deck before recycling; no card repeats within a turn.
  const unused=[...match.remaining];
  const recycled=shuffle(match.cards.filter(card=>!unused.includes(card)),rng);
  let remaining=[...recycled,...unused];
  if(match.lastCard&&remaining.length>1&&remaining.at(-1)===match.lastCard){[remaining[0],remaining[remaining.length-1]]=[remaining.at(-1),remaining[0]]}
  return {round:turn.round,teamId:turn.team.id,card:remaining.pop(),remaining,results:[],closed:false};
}
export function markCard(turn,result){
  if(!turn||turn.closed||!turn.card||!['correct','passed'].includes(result))return turn;
  const results=[...turn.results,{word:turn.card,result}];const remaining=[...turn.remaining];
  return {...turn,card:remaining.pop()??null,remaining,results,closed:remaining.length===0&&turn.remaining.length===0};
}
export function finishTurn(match,turn){
  const info=turnInfo(match);
  if(!info||!turn||turn.teamId!==info.team.id||turn.round!==info.round)return match;
  const correct=turn.results.filter(item=>item.result==='correct').length;
  // A displayed but unanswered card can return to the pool without changing the score.
  const remaining=turn.card?[turn.card,...turn.remaining]:turn.remaining;
  return {...match,remaining,lastCard:turn.results.at(-1)?.word??match.lastCard,turnIndex:match.turnIndex+1,teams:match.teams.map((team,index)=>index===info.teamIndex?{...team,score:team.score+correct,turns:team.turns+1}:team),history:[...match.history,{teamId:info.team.id,teamName:info.team.name,round:info.round,correct,passed:turn.results.length-correct,results:turn.results}]};
}
export function leaderboard(match){const ordered=[...match.teams].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'es'));return ordered.map((team,index)=>({...team,rank:ordered.findIndex(t=>t.score===team.score)+1}))}
export function validateSavedMatch(x){
 if(!x||!Array.isArray(x.teams)||x.teams.length<1||x.teams.length>12||!Array.isArray(x.cards)||x.cards.length<2||!Array.isArray(x.remaining)||!Array.isArray(x.history))return false;
 if(!Number.isInteger(x.rounds)||x.rounds<1||x.rounds>10||![30,45,60,90,120].includes(x.duration)||!Number.isInteger(x.turnIndex)||x.turnIndex<0||x.turnIndex>x.teams.length*x.rounds)return false;
 return x.teams.every(t=>typeof t.id==='string'&&typeof t.name==='string'&&typeof t.color==='string'&&Number.isInteger(t.score)&&t.score>=0&&Number.isInteger(t.turns)&&t.turns>=0&&t.turns<=x.rounds)&&x.cards.every(c=>typeof c==='string'&&c.length<=100)&&x.remaining.every(c=>x.cards.includes(c))&&x.history.length===x.turnIndex;
}
export function formatTime(seconds){const sec=Math.max(0,Math.ceil(seconds));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function glyphWidth(char){if(char===' ')return .35;if(/[WM]/.test(char))return .99;if(/[mw]/.test(char))return .87;if(/[iIl1.,!|]/.test(char))return .35;if(/[A-ZÁÉÍÓÚÑ]/.test(char))return .72;return .61}
export function wordFontSize(width,height,word,maxLines=6){
 const w=Math.max(1,width-6),h=Math.max(1,height-4);
 const max=Math.max(14,Math.min(144,Math.floor(h*.88),Math.floor(w*.37)));
 const fits=size=>{
  const maxUnits=w/size;let lines=1,used=0;
  for(const token of String(word).split(/\s+/)){
   let units=[...token].reduce((sum,c)=>sum+glyphWidth(c),0);
   if(used&&used+.35+units>maxUnits){lines++;used=0}
   if(used){used+=.35}
   while(units>maxUnits){lines++;units-=maxUnits}
   used+=units;
  }
  return lines<=maxLines&&lines*size*1.12<=h;
 };
 for(let size=max;size>=14;size--)if(fits(size))return size;
 return 14;
}
