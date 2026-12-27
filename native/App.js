import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DeviceMotion } from 'expo-sensors';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import AsyncStorage from '@react-native-async-storage/async-storage';
import decks from './src/decks.json';
import { requestBrowserMotion, subscribeBrowserMotion, browserCalibrationStep, browserGestureResult, readBrowserProfile, saveBrowserDirection } from './src/browser-motion.mjs';
import { createBrowserAudio } from './src/browser-audio.mjs';
import { TEAM_COLORS, createMatch, startTurn, markCard, finishTurn, turnInfo, leaderboard, formatTime, wordFontSize, validateSavedMatch } from './src/game.mjs';
import { newTiltState, processTilt, calibrationStep, classify, gravityVector, canStartLandscape, portraitHold } from './src/tilt.mjs';

const C={bg:'#14152B',panel:'#212443',line:'#3B3E61',accent:'#FFCF71',text:'#FBF9FF',muted:'#C5C9E3',purple:'#9C8BFF',good:'#65E4B0',bad:'#FFAFB9'};
const SAVE_KEY='charadas.native.match.v1', PREF_KEY='charadas.native.preferences.v1';
const allWords=[...new Set(decks.flatMap(d=>d.words||[]))];
const mono={fontVariant:['tabular-nums']};
const platformNative=Platform.OS!=='web';
const now=()=>Date.now();
const noCalibration=()=>({posture:'unknown',center:false,down:0,up:false});
const icons={quick:'flash-outline',teams:'people-outline'};
function FIcon({name,size=22,color=C.text}){return <Ionicons name={name} size={size} color={color} />;}
function Button({title,onPress,icon,kind='primary',disabled=false,style,accessibilityLabel}){
 return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel||title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,kind==='primary'?styles.primary:kind==='danger'?styles.danger:styles.secondary,pressed&&!disabled&&styles.pressed,disabled&&styles.disabled,style]}>
 {icon&&<FIcon name={icon} color={kind==='primary'?C.bg:C.text} size={20}/>}
 <Text numberOfLines={2} style={[styles.buttonLabel,kind==='primary'&&styles.primaryLabel]}>{title}</Text>
 </Pressable>
}
function IconButton({name,label,onPress,disabled=false}){return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.iconButton,pressed&&styles.pressed,disabled&&styles.disabled]}><FIcon name={name} size={22}/></Pressable>}
function Panel({children,style}){return <View style={[styles.panel,style]}>{children}</View>}
function Section({title,sub,children}){return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{sub?<Text style={styles.sub}>{sub}</Text>:null}{children}</View>}
function Choices({options,value,onChange,format=v=>String(v),label}){
 return <View accessibilityLabel={label} style={styles.choiceRow}>{options.map(v=><Pressable key={v} accessibilityRole="radio" accessibilityState={{checked:value===v}} onPress={()=>onChange(v)} style={[styles.choice,value===v&&styles.choiceSelected]}><Text style={[styles.choiceText,value===v&&styles.choiceTextSelected]}>{format(v)}</Text></Pressable>)}</View>
}
function Toggle({title,description,value,onChange,icon}){
 return <View style={styles.toggle}><View style={styles.toggleIcon}><FIcon name={icon} color={C.accent} size={20}/></View><View style={styles.toggleCopy}><Text style={styles.textStrong}>{title}</Text>{description&&<Text style={styles.small}>{description}</Text>}</View><Switch accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{false:C.line,true:'#5A4EB3'}} thumbColor={value?C.accent:'#CED0E1'}/></View>
}
function KeepOn(){useKeepAwake(undefined,{suppressDeactivateWarnings:true});return null}
function useNativeEffects(){
 const count=useAudioPlayer(require('./assets/sfx/count.wav'),{downloadFirst:true});
 const start=useAudioPlayer(require('./assets/sfx/start.wav'),{downloadFirst:true});
 const correct=useAudioPlayer(require('./assets/sfx/correct.wav'),{downloadFirst:true});
 const pass=useAudioPlayer(require('./assets/sfx/pass.wav'),{downloadFirst:true});
 const end=useAudioPlayer(require('./assets/sfx/end.wav'),{downloadFirst:true});
 const tick=useAudioPlayer(require('./assets/sfx/tick.wav'),{downloadFirst:true});
 return useCallback(kind=>{const player={count,start,correct,pass,end,tick}[kind];if(player){try{player.volume=.95;player.seekTo(0).catch(()=>{}).then(()=>{try{player.play()}catch{}})}catch{}}},[count,start,correct,pass,end,tick]);
}
const browserAudio=platformNative?null:createBrowserAudio();
const useEffects=platformNative?useNativeEffects:()=>useCallback(kind=>browserAudio.play(kind),[]);
function useStorage(){
 const [ready,setReady]=useState(false),[saved,setSaved]=useState(null),[prefs,setPrefs]=useState({sound:true,motion:true,haptics:true});
 useEffect(()=>{let live=true;Promise.all([AsyncStorage.getItem(SAVE_KEY),AsyncStorage.getItem(PREF_KEY)]).then(([m,q])=>{
   if(!live)return;
   try{const x=m&&JSON.parse(m);if(validateSavedMatch(x))setSaved(x)}catch{}
   try{const x=q&&JSON.parse(q);if(x)setPrefs({sound:x.sound!==false,motion:x.motion!==false,haptics:x.haptics!==false})}catch{}
 }).catch(()=>{}).finally(()=>{if(live)setReady(true)});return()=>{live=false}},[]);
 function persistMatch(value){setSaved(value);(value?AsyncStorage.setItem(SAVE_KEY,JSON.stringify(value)):AsyncStorage.removeItem(SAVE_KEY)).catch(()=>{})}
 function savePrefs(value){setPrefs(value);AsyncStorage.setItem(PREF_KEY,JSON.stringify(value)).catch(()=>{})}
 return {ready,saved,prefs,persistMatch,savePrefs};
}

function AppContent(){
 const {width,height}=useWindowDimensions();
 const wide=width>=720, landscape=width>height;
 const landscapeRef=useRef(landscape);landscapeRef.current=landscape;
 const storage=useStorage();
 const playSound=useEffects();
 const [screen,setScreen]=useState('home'),[phase,setPhaseState]=useState('idle');
 const [installPrompt,setInstallPrompt]=useState(null),[installGuide,setInstallGuide]=useState(false),[offlineReady,setOfflineReady]=useState(false);
 useEffect(()=>{if(platformNative)return;const prompt=e=>{e.preventDefault();setInstallPrompt(e)};const installed=()=>{setInstallPrompt(null);setInstallGuide(false)};window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',installed);let active=true;const sw=navigator.serviceWorker;const checkOffline=async()=>{try{const reg=await sw?.getRegistration(window.location.href);if(active){const scope=new URL('./',window.location.href).href;const keys=await window.caches?.keys()||[];setOfflineReady(!!reg?.active&&!!sw.controller&&!reg.installing&&!reg.waiting&&reg.scope===scope&&keys.some(key=>key.startsWith('charadas-pwa-next:'+scope+':')))}}catch{}};checkOffline();sw?.addEventListener('controllerchange',checkOffline);sw?.ready.then(checkOffline).catch(()=>{});return()=>{active=false;sw?.removeEventListener('controllerchange',checkOffline);window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',installed)}},[]);
 const phaseRef=useRef('idle'),[mode,setMode]=useState('teams'),[names,setNames]=useState(['Equipo 1','Equipo 2']);
 const [rounds,setRounds]=useState(3),[duration,setDuration]=useState(60),[category,setCategory]=useState('mix'),[custom,setCustom]=useState('');
 const [match,setMatch]=useState(null),matchRef=useRef(null),[turn,setTurn]=useState(null),turnRef=useRef(null);
 const [seconds,setSeconds]=useState(60),[countdown,setCountdown]=useState(3),[feedback,setFeedback]=useState(null),[notice,setNotice]=useState('');
 const [webDirectionReady,setWebDirectionReady]=useState(platformNative),webSourceRef=useRef(''),webProfileRef=useRef(platformNative?{}:readBrowserProfile());
 const [sensorStatus,setSensorStatus]=useState('idle'),[sensorOn,setSensorOn]=useState(false),[positionReady,setPositionReady]=useState(false),[physicalPortrait,setPhysicalPortrait]=useState(false),[calibration,setCalibration]=useState(noCalibration());
 const portraitSinceRef=useRef(null),calibrationRef=useRef(noCalibration()),tiltRef=useRef(newTiltState()),prefsRef=useRef(storage.prefs);
 const [returnScreen,setReturnScreen]=useState('home');
 const timerRef=useRef(null),deadlineRef=useRef(0),remainingMs=useRef(0),feedbackUntilRef=useRef(0),feedbackTimer=useRef(null),busyRef=useRef(false),finishedRef=useRef(false),markRef=useRef(()=>{}),finishRef=useRef(()=>{}),lastTickRef=useRef(-1),sensorTimerRef=useRef(null);
 const [wordBox,setWordBox]=useState({width:width-36,height:Math.max(110,height-180)});
 useEffect(()=>{prefsRef.current=storage.prefs},[storage.prefs]);
 const sound=useCallback(kind=>{if(prefsRef.current.sound)playSound(kind)},[playSound]);
 function buzz(kind){if(!prefsRef.current.haptics)return;if(!platformNative){try{navigator.vibrate?.(kind==='correct'?45:25)}catch{}return}try{(kind==='correct'?Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success):Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(()=>{})}catch{}}
 const setPhase=value=>{phaseRef.current=value;setPhaseState(value)};
 const setMatchData=value=>{matchRef.current=value;setMatch(value);storage.persistMatch(value)};
 const setTurnData=value=>{turnRef.current=value;setTurn(value)};
 function clearClock(){clearInterval(timerRef.current);timerRef.current=null;clearTimeout(feedbackTimer.current);feedbackTimer.current=null}
 async function lockLandscape(){if(!platformNative)return;try{await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE)}catch{}}
 async function restoreOrientation(){if(!platformNative)return;try{await ScreenOrientation.unlockAsync()}catch{}}
 useEffect(()=>{setAudioModeAsync({playsInSilentMode:true,shouldPlayInBackground:false}).catch(()=>{});return()=>{clearClock();clearTimeout(sensorTimerRef.current);restoreOrientation()}},[]);
 async function motionPermission(){
   if(!prefsRef.current.motion){setSensorStatus('buttons');return false}
   if(!platformNative){setSensorStatus('checking');const status=await requestBrowserMotion();setSensorStatus(status);return status==='waiting'}
   try{setSensorStatus('checking');const permission=await DeviceMotion.requestPermissionsAsync();if(!permission.granted){setSensorStatus('denied');return false}if(!(await DeviceMotion.isAvailableAsync())){setSensorStatus('unavailable');return false}setSensorStatus('waiting');return true}catch{setSensorStatus('unavailable');return false}
 }
 function startSensorTimeout(){clearTimeout(sensorTimerRef.current);sensorTimerRef.current=setTimeout(()=>setSensorStatus(s=>s==='waiting'?'unavailable':s),3000)}
 useEffect(()=>{
   if(!sensorOn||!['round','calibration'].includes(screen))return;
   let seen=false;let subscription;tiltRef.current=newTiltState();
   function onVector(vector,reset=false,source='native'){
     const firstWebCalibration=!platformNative&&screen==='round'&&phaseRef.current==='aligning'&&!webProfileRef.current[source];
     if(!platformNative){webSourceRef.current=source;setWebDirectionReady([1,-1].includes(webProfileRef.current[source]));}
     if(reset){tiltRef.current=newTiltState();portraitSinceRef.current=null;setPositionReady(false);if(screen==='calibration'||firstWebCalibration){calibrationRef.current=noCalibration();setCalibration(noCalibration())}}
     if(screen==='round'&&!['aligning','countdown','play','paused'].includes(phaseRef.current))return;
     const data=processTilt(tiltRef.current,vector,now());tiltRef.current=data.state;
     setPositionReady(data.neutral);
     const pose=portraitHold(portraitSinceRef.current,data.sample,now());portraitSinceRef.current=pose.since;setPhysicalPortrait(pose.blocked);
     if(data.sample&&!seen){seen=true;setSensorStatus('active');clearTimeout(sensorTimerRef.current)}
     if((screen==='calibration'||firstWebCalibration)&&data.sample&&landscapeRef.current){
       const previous=calibrationRef.current;
       const next=platformNative?calibrationStep(previous,data):browserCalibrationStep(previous,data);
       if(next.center!==previous.center||next.down!==previous.down||next.up!==previous.up||next.posture!==previous.posture){
         calibrationRef.current=next;setCalibration(next);
         if(next.down&&!previous.down)sound('correct');
         if(next.up&&!previous.up){if(!platformNative){webProfileRef.current=saveBrowserDirection(webProfileRef.current,source,next.down);setWebDirectionReady(true)}sound('start')}
       }
     }else if(screen==='round'&&phaseRef.current==='play'&&landscapeRef.current&&data.gesture){
       const result=platformNative?classify(data.gesture,data.state.posture):browserGestureResult(data.gesture,data.state.posture,source,webProfileRef.current);
       if(result)markRef.current(result)
     }
   }
   try{if(platformNative){DeviceMotion.setUpdateInterval(40);subscription=DeviceMotion.addListener(event=>onVector(gravityVector(event)))}else{subscription=subscribeBrowserMotion(onVector)}}catch{setSensorStatus('unavailable')}
   return()=>{subscription?.remove();clearTimeout(sensorTimerRef.current)};
 },[sensorOn,screen,sound]);
 useEffect(()=>{
   const listener=AppState.addEventListener('change',state=>{
     if(state!=='active'&&phaseRef.current==='play'){
       if(!turnRef.current?.card){finishRef.current();return}
       remainingMs.current=Math.max(0,deadlineRef.current-now());
       clearClock();setFeedback(null);setPhase('paused');tiltRef.current=newTiltState();
     }else if(state!=='active'&&phaseRef.current==='countdown'){
       clearClock();setPhase('paused');remainingMs.current=(matchRef.current?.duration||60)*1000;
     }
   });return()=>listener.remove();
 },[]);
 function updatePref(key,value){if(key==='sound'&&value)browserAudio?.unlock();const next={...prefsRef.current,[key]:value};prefsRef.current=next;storage.savePrefs(next)}
 function addTeam(){if(names.length<12)setNames(prev=>[...prev,'Equipo '+(prev.length+1)])}
 function removeTeam(index){if(names.length>2)setNames(prev=>prev.filter((_,i)=>i!==index))}
 function openMatch(){
   if(prefsRef.current.sound)browserAudio?.unlock();
   try{
     let words=category==='mix'?allWords:category==='custom'?[...new Set(custom.split(/[,\n]+/).map(x=>x.trim()).filter(Boolean))]:decks.find(d=>d.id===category)?.words;
     const data=createMatch({mode,names,rounds,duration,words:words||[],category:decks.find(d=>d.id===category)?.name||'Mezcla'});
     setMatchData(data);setNotice('');setScreen('turn');
   }catch(e){setNotice(e.message)}
 }
 function restoreMatch(){if(storage.saved){matchRef.current=storage.saved;setMatch(storage.saved);setScreen(turnInfo(storage.saved)?'turn':'leaderboard')}}
 async function openCalibration(from){
   if(busyRef.current)return;busyRef.current=true;browserAudio?.unlock();
   setReturnScreen(from);calibrationRef.current=noCalibration();setCalibration(noCalibration());tiltRef.current=newTiltState();setSensorOn(false);setPositionReady(false);setPhysicalPortrait(false);portraitSinceRef.current=null;setSensorStatus('checking');setScreen('calibration');
   if(!prefsRef.current.motion)updatePref('motion',true);
   const permission=motionPermission();await lockLandscape();
   const ok=await permission;setSensorOn(ok);if(ok)startSensorTimeout();busyRef.current=false;
 }
 function closeCalibration(){if(busyRef.current)return;setSensorOn(false);restoreOrientation();setScreen(returnScreen)}
 function startClock(ms){
   tiltRef.current=newTiltState();setPositionReady(false);
   clearInterval(timerRef.current);setFeedback(null);feedbackUntilRef.current=0;deadlineRef.current=now()+ms;lastTickRef.current=-1;setSeconds(Math.ceil(ms/1000));setPhase('play');sound('start');
   timerRef.current=setInterval(()=>{
     if(phaseRef.current!=='play')return;
     const left=Math.max(0,deadlineRef.current-now()),sec=Math.ceil(left/1000);setSeconds(sec);
     if(sec<=3&&sec>0&&sec!==lastTickRef.current){lastTickRef.current=sec;sound('tick')}
     if(left<=0)finishRef.current()
   },100)
 }
 async function beginRound(){
   if(busyRef.current||!matchRef.current||!turnInfo(matchRef.current))return;
   if(prefsRef.current.sound)browserAudio?.unlock();
   busyRef.current=true;finishedRef.current=false;clearClock();setFeedback(null);feedbackUntilRef.current=0;tiltRef.current=newTiltState();setPositionReady(false);setPhysicalPortrait(false);portraitSinceRef.current=null;setWebDirectionReady(platformNative);calibrationRef.current=noCalibration();setCalibration(noCalibration());
   const data=startTurn(matchRef.current);setTurnData(data);setSeconds(matchRef.current.duration);remainingMs.current=matchRef.current.duration*1000;setCountdown(3);setPhase('preparing');setScreen('round');
   const ok=await motionPermission();if(finishedRef.current){busyRef.current=false;return}setSensorOn(ok);if(ok)startSensorTimeout();
   await lockLandscape();await setAudioModeAsync({playsInSilentMode:true,shouldPlayInBackground:false}).catch(()=>{});
   if(finishedRef.current){busyRef.current=false;return}
   setPhase('aligning');busyRef.current=false;
 }
 function startCountdown(){
   clearInterval(timerRef.current);setCountdown(3);setPhase('countdown');sound('count');let c=3;
   timerRef.current=setInterval(()=>{if(phaseRef.current!=='countdown')return;c--;if(c>0){setCountdown(c);sound('count')}else{clearInterval(timerRef.current);startClock(remainingMs.current)}},1000);
 }
 useEffect(()=>{
   if(screen!=='round')return;
   if(phaseRef.current==='aligning'&&canStartLandscape(landscape,sensorStatus,positionReady)&&(platformNative||sensorStatus!=='active'||webDirectionReady)){startCountdown();return}
   if((!landscape||physicalPortrait)&&['play','countdown'].includes(phaseRef.current)){
     if(phaseRef.current==='play'&&!turnRef.current?.card){finishRef.current();return}
     remainingMs.current=phaseRef.current==='play'?Math.max(0,deadlineRef.current-now()):(matchRef.current?.duration||60)*1000;
     clearClock();setFeedback(null);setPhase('paused');tiltRef.current=newTiltState();setPositionReady(false);
   }
 },[screen,phase,landscape,physicalPortrait,sensorStatus,positionReady,webDirectionReady]);
 function finish(){
   if(finishedRef.current)return;
   finishedRef.current=true;clearClock();clearTimeout(sensorTimerRef.current);setSensorOn(false);
   const current=turnRef.current, game=matchRef.current;
   if(!current||!game){setPhase('idle');setScreen('turn');restoreOrientation();return}
   const next=finishTurn(game,current);setMatchData(next);setPhase('idle');sound('end');setFeedback(null);restoreOrientation();setScreen('results');
 }
 finishRef.current=finish;
 function mark(result){
   if(!landscapeRef.current||phaseRef.current!=='play'||finishedRef.current||!turnRef.current?.card||now()<feedbackUntilRef.current)return;
   if(now()>=deadlineRef.current){finish();return}
   const data=markCard(turnRef.current,result);if(data===turnRef.current)return;
   setTurnData(data);feedbackUntilRef.current=now()+350;
   tiltRef.current={...tiltRef.current,armed:false,neutralSince:null,lastGesture:now()};
   setFeedback(result);sound(result==='correct'?'correct':'pass');buzz(result);
   clearTimeout(feedbackTimer.current);feedbackTimer.current=setTimeout(()=>{setFeedback(null);if(!turnRef.current?.card)finishRef.current()},340);
 }
 markRef.current=mark;
 function resume(){if(prefsRef.current.sound)browserAudio?.unlock();if(phaseRef.current!=='paused'||!canStartLandscape(landscapeRef.current,sensorStatus,positionReady))return;tiltRef.current=newTiltState();if(remainingMs.current<=0)finish();else startClock(remainingMs.current)}
 function quitMatch(){Alert.alert('¿Terminar esta partida?','Se perderá la partida guardada.',[{text:'Cancelar',style:'cancel'},{text:'Terminar',style:'destructive',onPress:()=>{clearClock();setSensorOn(false);setMatchData(null);setTurnData(null);setPhase('idle');restoreOrientation();setScreen('home')}}])}
 const info=match&&turnInfo(match),last=match?.history.at(-1),rank=match?leaderboard(match):[];
 const header=(title,subtitle,onBack)=> <View style={styles.header}>{onBack&&<IconButton name="chevron-back" label="Volver" onPress={onBack}/>}<View style={styles.headerCopy}><Text style={styles.topTitle}>{title}</Text>{subtitle&&<Text style={styles.small}>{subtitle}</Text>}</View></View>;
 const logo=<Image source={require('./assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors accessible={false}/>;
 const scroll=(children)=> <ScrollView contentContainerStyle={[styles.scrollContent,wide&&{maxWidth:820}]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>;
 const board=(compact=false)=><View style={styles.board}>{rank.map((team,index)=> <View key={team.id} style={styles.rankRow}><View style={[styles.rankBadge,{backgroundColor:team.color}]}><Text style={styles.rankNumber}>{team.rank}</Text></View><View style={styles.flex}><Text style={styles.textStrong} numberOfLines={1}>{team.name}</Text><Text style={styles.small}>{team.turns} / {match.rounds} rondas</Text></View><Text style={styles.rankPoints}>{team.score}</Text>{!compact&&<Text style={styles.small}>pts</Text>}</View>)}</View>;
 const activeStyle=feedback==='correct'?styles.gameGood:feedback==='passed'?styles.gamePass:styles.gameBase;
 const resultColor=feedback==='correct'?C.good:feedback==='passed'?C.bad:C.text;
 if(!storage.ready)return <SafeAreaView style={styles.safe}><StatusBar style="light"/><View style={styles.centered}>{logo}<Text style={styles.sectionTitle}>Charadas Express</Text></View></SafeAreaView>;
 if(screen==='round'){
   const needsRotation=!landscape||physicalPortrait;
   const needsWebCalibration=!platformNative&&phase==='aligning'&&sensorStatus==='active'&&!webDirectionReady;
   const calibrationWord=!calibration.center?'Centro':!calibration.down?'Abajo':'Arriba';
   const calibrationHint=!calibration.center?'Pantalla hacia el equipo, estable y horizontal.':!calibration.down?'Incliná la pantalla hacia el suelo y regresá al centro.':'Volvé al centro e incliná la pantalla hacia el cielo.';
   const label=needsRotation?'Orientación horizontal':phase==='aligning'?(needsWebCalibration?'Calibración rápida (una vez)':'Colocá el teléfono en la frente'):phase==='preparing'?'Preparando teléfono':phase==='countdown'?'Preparados':phase==='paused'?'En pausa':feedback==='correct'?'Acierto':feedback==='passed'?'Pasada':'Adiviná la palabra';
   const word=needsRotation?'Girá el teléfono':phase==='aligning'?(needsWebCalibration?calibrationWord:'Listos…'):phase==='countdown'?String(countdown):phase==='preparing'?'Preparados':phase==='paused'?'Pausa':feedback==='correct'?'Correcto':feedback==='passed'?'Siguiente':turn?.card||'Fin del mazo';
   const score=turn?.results.filter(x=>x.result==='correct').length||0;
   const progress=match?Math.max(0,Math.min(1,seconds/match.duration)):0;
   return <SafeAreaView style={[styles.safe,activeStyle]} edges={['left','right','top','bottom']}><StatusBar hidden style="light"/>{platformNative&&['aligning','countdown','play'].includes(phase)&&<KeepOn/>}
     <View style={styles.gameHeader}><View style={styles.gameTeam}><View style={[styles.teamDot,{backgroundColor:info?.team.color||C.accent}]}/><Text numberOfLines={1} style={styles.gameTeamName}>{info?.team.name||'Ronda'}</Text></View><Text style={styles.gameTimer} accessibilityLabel={'Tiempo restante '+formatTime(seconds)}>{formatTime(seconds)}</Text><View style={styles.scorePill}><FIcon name="checkmark-circle-outline" color={C.good} size={19}/><Text style={styles.scoreText}>{score}</Text></View><IconButton name={storage.prefs.sound?'volume-high-outline':'volume-mute-outline'} label={storage.prefs.sound?'Silenciar efectos':'Activar efectos'} onPress={()=>updatePref('sound',!storage.prefs.sound)}/><IconButton name="close" label="Terminar turno" onPress={()=>{if(!platformNative){finish();return}if(['aligning','countdown','preparing'].includes(phaseRef.current)){remainingMs.current=(matchRef.current?.duration||60)*1000;clearClock();setPhase('paused')}else if(phaseRef.current==='play'){remainingMs.current=Math.max(0,deadlineRef.current-now());clearClock();setPhase('paused')}Alert.alert('¿Terminar turno?','Se conservarán los aciertos.',[{text:'Continuar',style:'cancel',onPress:resume},{text:'Terminar',onPress:finish}])}}/></View>
     <View style={styles.progressTrack}><View style={[styles.progressFill,{width:(progress*100)+'%',backgroundColor:seconds<=10?C.bad:C.accent}]}/></View>
     <View style={styles.gameCenter}><Text style={styles.gameEyebrow}>{label.toUpperCase()}</Text><View style={styles.wordBox} onLayout={e=>setWordBox({width:e.nativeEvent.layout.width,height:e.nativeEvent.layout.height})}><Text adjustsFontSizeToFit minimumFontScale={.20} numberOfLines={width>height?4:6} style={[styles.gameWord,Platform.OS==='web'&&{overflowWrap:'anywhere',wordBreak:'break-word'},{fontSize:wordFontSize(wordBox.width,wordBox.height,word,width>height?4:6),color:resultColor}]}>{word}</Text></View>
       {needsRotation?<Text style={styles.gameHint}>Girá 90° y sostené el teléfono horizontal. Si no gira la pantalla, desactivá el bloqueo de rotación.</Text>:phase==='aligning'?<><Text style={styles.gameHint}>{needsWebCalibration?calibrationHint:'Sostené el teléfono horizontal, pantalla hacia el equipo, hasta que empiece la cuenta.'}</Text></>:phase==='preparing'?<Text style={styles.gameHint}>Preparando orientación horizontal…</Text>:phase==='countdown'?<Text style={styles.gameHint}>Colocá el teléfono frente a la frente</Text>:phase==='paused'?<Button title="Continuar" onPress={resume} disabled={!canStartLandscape(landscape,sensorStatus,positionReady)} icon="play" style={{minWidth:180}}/>:null}
     </View>
     <View style={styles.gameActions}>{needsWebCalibration?<Button title="Jugar con botones" kind="secondary" icon="hand-left-outline" style={styles.gameAction} onPress={()=>{updatePref('motion',false);setSensorOn(false);setSensorStatus('buttons');setPositionReady(false)}}/>:<><Button title="Pasar" icon="arrow-up" kind="secondary" style={styles.gameAction} disabled={needsRotation||phase!=='play'||!!feedback} onPress={()=>mark('passed')}/><Button title="Acerté" icon="arrow-down" style={[styles.gameAction,{backgroundColor:C.good}]} disabled={needsRotation||phase!=='play'||!!feedback} onPress={()=>mark('correct')}/></>}</View>
     <Text numberOfLines={2} style={styles.gameHint}>{sensorStatus==='active'?(!platformNative&&!webDirectionReady?'Calibrá ambos gestos primero; también podés jugar con botones.':'Pantalla hacia el suelo: acierto. Hacia el cielo: pasar. Regresá al centro.'):sensorStatus==='waiting'?'Esperando movimiento; podés usar los botones.':platformNative?'Usá los botones. El sensor no está activo.':'Sin sensor: permití movimiento en Safari/Chrome o usá los botones.'}</Text>
     </SafeAreaView>
 }
 if(screen==='calibration')return <SafeAreaView style={styles.safe}><StatusBar style="light"/>{header('Probar inclinación','Calibración en la posición de juego',closeCalibration)}{scroll(<><View style={styles.calibrationHero}><FIcon name="phone-landscape-outline" size={76} color={C.accent}/><Text style={styles.heroSmall}>Colocá el teléfono horizontal</Text><Text style={styles.centerMuted}>Sostené la pantalla hacia el equipo. Luego inclinala hacia el suelo y hacia el cielo, regresando al centro entre cada movimiento.</Text></View><Panel><View style={styles.calibrationRow}><FIcon name={calibration.center?'checkmark-circle':'radio-button-off'} color={calibration.center?C.good:C.muted}/><Text style={styles.textStrong}>Centro</Text></View><View style={styles.calibrationRow}><FIcon name={calibration.down?'checkmark-circle':'radio-button-off'} color={calibration.down?C.good:C.muted}/><Text style={styles.textStrong}>Abajo: acierto</Text></View><View style={styles.calibrationRow}><FIcon name={calibration.up?'checkmark-circle':'radio-button-off'} color={calibration.up?C.good:C.muted}/><Text style={styles.textStrong}>Arriba: pasar</Text></View><Text style={[styles.sub,{color:calibration.up?C.good:C.muted}]}>{calibration.up?(platformNative?'Gestos verificados en horizontal.':'Gestos verificados y guardados en este navegador.'):sensorStatus==='denied'||sensorStatus==='unavailable'||sensorStatus==='buttons'?'No hay acceso al sensor. Podés jugar con los botones.':!calibration.center?'Mantené el teléfono horizontal, con la pantalla hacia el equipo.':!calibration.down?'Ahora incliná la pantalla hacia el suelo.':'Volvé al centro e incliná la pantalla al cielo.'}</Text></Panel><Button title="Probar sonido" kind="secondary" icon="volume-high-outline" onPress={()=>{browserAudio?.unlock();if(!prefsRef.current.sound)updatePref('sound',true);playSound('correct')}}/><Button title="Volver" icon="checkmark" onPress={closeCalibration}/></>)} </SafeAreaView>;
 if(screen==='turn'&&info)return <SafeAreaView style={styles.safe}><StatusBar style="light"/>{header('Siguiente turno','Ronda '+info.round+' de '+info.total,()=>setScreen('home'))}{scroll(<><View style={[styles.turnHero,{borderColor:info.team.color}]}><View style={[styles.turnIcon,{backgroundColor:info.team.color}]}><FIcon name="people-outline" color={C.bg} size={36}/></View><Text style={styles.eyebrow}>LE TOCA A</Text><Text style={styles.teamHero}>{info.team.name}</Text><Text style={styles.centerMuted}>{match.category} · {match.duration} segundos</Text></View><Panel><Text style={styles.textStrong}>Cómo jugar este turno</Text><Text style={styles.sub}>Una persona sostiene el teléfono sobre la frente. Su equipo da pistas sin decir la palabra. Cambien de persona en la siguiente ronda.</Text></Panel>{board(true)}<Button title="Probar inclinación" kind="secondary" icon="phone-landscape-outline" onPress={()=>openCalibration('turn')}/></>)}<View style={styles.footer}><Button title="Empezar turno" icon="play" onPress={beginRound}/></View></SafeAreaView>;
 if(screen==='results'&&last)return <SafeAreaView style={styles.safe}><StatusBar style="light"/>{header('Resultado del turno','Ronda '+last.round+' · '+last.teamName)}{scroll(<><View style={styles.resultHero}><FIcon name="trophy-outline" color={C.accent} size={48}/><Text style={styles.bigScore}>{last.correct}</Text><Text style={styles.sectionTitle}>Aciertos</Text><Text style={styles.centerMuted}>{last.passed} {last.passed===1?'tarjeta pasada':'tarjetas pasadas'}</Text></View>{board(true)}<Section title="Tarjetas del turno"><Panel>{last.results.length?last.results.map((r,i)=><View style={styles.cardResult} key={i}><Text style={styles.resultWord}>{r.word}</Text><FIcon name={r.result==='correct'?'checkmark-circle':'arrow-forward-circle-outline'} color={r.result==='correct'?C.good:C.bad}/></View>):<Text style={styles.sub}>No se registraron tarjetas.</Text>}</Panel></Section></>)}<View style={styles.footer}><Button title={info?'Siguiente equipo':'Ver clasificación final'} icon={info?'arrow-forward':'trophy-outline'} onPress={()=>setScreen(info?'turn':'leaderboard')}/></View></SafeAreaView>;
 if(screen==='leaderboard'&&match){
   const winners=rank.filter(t=>t.score===rank[0].score);
   return <SafeAreaView style={styles.safe}><StatusBar style="light"/>{header('Clasificación final','Partida completada',()=>setScreen('home'))}{scroll(<><View style={styles.resultHero}><FIcon name="trophy" size={62} color={C.accent}/><Text style={styles.heroSmall}>{winners.length>1?'¡Empate!':match.mode==='quick'?'¡Buena ronda!':'¡Equipo ganador!'}</Text><Text style={styles.teamHero}>{winners.map(t=>t.name).join(' · ')}</Text><Text style={styles.bigScore}>{rank[0].score}</Text><Text style={styles.centerMuted}>Puntos</Text></View>{board()}<Button title="Nueva partida" icon="refresh" onPress={()=>{setMatchData(null);setScreen('home')}}/></>)} </SafeAreaView>
 }
 return <SafeAreaView style={styles.safe}><StatusBar style="light"/><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined}>{scroll(<>
   <View style={styles.brandRow}>{logo}<View style={styles.flex}><Text style={styles.eyebrow}>JUEGO DE FIESTA</Text><Text style={styles.brand}>Charadas Express</Text></View><View style={styles.badge}><FIcon name="cloud-offline-outline" color={C.accent} size={15}/><Text style={styles.badgeText}>{platformNative||offlineReady?'SIN RED':'WEB'}</Text></View></View>
   <View style={styles.hero}><Text style={styles.heroTitle}>Poné la frente. <Text style={{color:C.accent}}>Que empiece el juego.</Text></Text><Text style={styles.sub}>Una pantalla, muchas personas, pistas y risas. Elegí la modalidad y pasá el teléfono por turnos.</Text></View>
   {!platformNative&&!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)&&<Panel><Button title={installPrompt||typeof navigator.install==='function'?'Instalar aplicación':'Cómo agregar a inicio'} icon="download-outline" kind="secondary" onPress={async()=>{if(installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice}catch{}setInstallPrompt(null)}else if(typeof navigator.install==='function'){try{await navigator.install()}catch{setInstallGuide(true)}}else setInstallGuide(!installGuide)}}/>{installGuide&&<Text style={styles.sub}>En iPhone, abrí en Safari, tocá Compartir y elegí Agregar a pantalla de inicio. Activá Abrir como app web si aparece y confirmá Agregar. En Android, elegí Instalar aplicación en el menú. Girá el teléfono al jugar.</Text>}<Text style={styles.small}>{offlineReady?'Recursos guardados para jugar sin conexión.':'Se requiere una primera carga con internet.'}</Text></Panel>}
   {storage.saved&&<Panel><View style={styles.resumeRow}><View style={styles.flex}><Text style={styles.textStrong}>{turnInfo(storage.saved)?'Partida guardada':'Última partida'}</Text><Text style={styles.small}>{storage.saved.teams.length} {storage.saved.teams.length===1?'equipo':'equipos'} · {storage.saved.turnIndex} turnos completados</Text></View><IconButton name="trash-outline" label="Eliminar partida guardada" onPress={quitMatch}/></View><Button title={turnInfo(storage.saved)?'Continuar partida':'Ver resultado'} kind="secondary" icon="arrow-forward" onPress={restoreMatch}/></Panel>}
   <Section title="1. Modalidad"><View style={styles.modeRow}>{['quick','teams'].map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{checked:mode===m}} onPress={()=>setMode(m)} style={[styles.modeCard,mode===m&&styles.selected]}><FIcon name={icons[m]} size={27} color={mode===m?C.accent:C.purple}/><Text style={styles.modeTitle}>{m==='quick'?'Rápida':'Por equipos'}</Text><Text style={styles.small}>{m==='quick'?'Una ronda':'Hasta 12 equipos'}</Text></Pressable>)}</View></Section>
   {mode==='teams'&&<Section title="2. Equipos" sub="Agregá tantos equipos como necesités. Cada uno puede tener varias personas."><Panel>{names.map((name,index)=><View style={styles.teamEdit} key={index}><View style={[styles.editDot,{backgroundColor:TEAM_COLORS[index]}]}/><TextInput accessibilityLabel={'Nombre del equipo '+(index+1)} style={styles.teamInput} value={name} maxLength={24} onChangeText={v=>setNames(prev=>prev.map((old,i)=>i===index?v:old))} placeholder={'Equipo '+(index+1)} placeholderTextColor={C.muted}/>{names.length>2&&<IconButton name="remove-circle-outline" label={'Quitar equipo '+(index+1)} onPress={()=>removeTeam(index)}/>}</View>)}<Button kind="secondary" title={'Agregar equipo ('+names.length+'/12)'} icon="add-circle-outline" disabled={names.length>=12} onPress={addTeam}/></Panel></Section>}
   <Section title={mode==='teams'?'3. Categoría':'2. Categoría'}><View style={styles.deckGrid}>{decks.map(d=><Pressable key={d.id} accessibilityRole="radio" accessibilityState={{checked:category===d.id}} onPress={()=>{setCategory(d.id);setNotice('')}} style={[styles.deckCard,{width:wide?'31.7%':'48.5%'},category===d.id&&styles.selected]}><FIcon name={d.icon} size={26} color={category===d.id?C.accent:C.purple}/><View style={styles.flex}><Text style={styles.deckName}>{d.name}</Text><Text style={styles.small}>{d.desc||d.words.length+' tarjetas'}</Text></View>{category===d.id&&<FIcon name="checkmark-circle" color={C.accent} size={18}/>}</Pressable>)}</View>{category==='custom'&&<TextInput multiline accessibilityLabel="Palabras personalizadas" style={styles.customInput} placeholder="Una palabra o frase por línea" placeholderTextColor={C.muted} value={custom} onChangeText={setCustom} maxLength={20000}/>}</Section>
   <Section title="Reglas"><Panel><Text style={styles.textStrong}>Tiempo por turno</Text><Choices label="Duración" options={[30,45,60,90,120]} value={duration} onChange={setDuration} format={v=>v+' s'}/>{mode==='teams'&&<><Text style={[styles.textStrong,{marginTop:12}]}>Rondas por equipo</Text><Choices label="Rondas" options={[1,2,3,5,10]} value={rounds} onChange={setRounds}/></>}<Text style={styles.small}>Cada equipo juega el mismo número de turnos.</Text></Panel></Section>
   <Section title="Controles"><Panel><Toggle title="Movimiento" description="Detecta inclinación física." icon="phone-landscape-outline" value={storage.prefs.motion} onChange={v=>updatePref('motion',v)}/><Toggle title="Efectos de sonido" description="Acierto, pase, cuenta regresiva y fin." icon="volume-high-outline" value={storage.prefs.sound} onChange={v=>{updatePref('sound',v);if(v)setAudioModeAsync({playsInSilentMode:true}).then(()=>playSound('correct')).catch(()=>{})}}/><Toggle title="Vibración" description="Confirmación táctil de cada gesto." icon="pulse-outline" value={storage.prefs.haptics} onChange={v=>updatePref('haptics',v)}/><Button title="Probar inclinación" kind="secondary" icon="phone-landscape-outline" onPress={()=>openCalibration('home')}/><Button title="Probar sonido" kind="secondary" icon="volume-high-outline" onPress={()=>{browserAudio?.unlock();if(!prefsRef.current.sound)updatePref('sound',true);setAudioModeAsync({playsInSilentMode:true}).then(()=>playSound('correct')).catch(()=>{})}}/></Panel><Text style={styles.small}>Tus tarjetas y puntajes se guardan localmente. Sin cuentas ni datos enviados.</Text></Section>
 </>)}<View style={styles.footer}>{notice?<Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>:null}<Button title="Preparar partida" icon="arrow-forward" onPress={openMatch}/><Text style={styles.footerNote}>{mode==='teams'?names.length+' equipos · '+rounds+' rondas · '+duration+' s':'Rápida · '+duration+' s'}</Text></View></KeyboardAvoidingView></SafeAreaView>;
}
export default function App(){return <SafeAreaProvider><AppContent/></SafeAreaProvider>}

const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},flex:{flex:1,minWidth:0},centered:{flex:1,alignItems:'center',justifyContent:'center',gap:12},
 scrollContent:{width:'100%',alignSelf:'center',padding:18,paddingBottom:28,gap:17},header:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:12,borderBottomWidth:1,borderColor:C.line,gap:12},headerCopy:{flex:1,minWidth:0},topTitle:{fontSize:21,fontWeight:'900',color:C.text},logo:{width:60,height:60,borderRadius:15},brandRow:{flexDirection:'row',alignItems:'center',gap:12},brand:{fontSize:20,fontWeight:'900',color:C.text,letterSpacing:-.6},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.3,color:C.accent},badge:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#29294B',padding:7,borderRadius:9},badgeText:{fontSize:9,fontWeight:'800',color:C.accent},hero:{paddingVertical:8,gap:8},heroTitle:{fontSize:36,fontWeight:'900',lineHeight:40,letterSpacing:-1.6,color:C.text},heroSmall:{fontSize:25,fontWeight:'900',color:C.text,textAlign:'center',lineHeight:29},sub:{fontSize:15,lineHeight:21,color:C.muted},small:{fontSize:12,lineHeight:17,color:C.muted},centerMuted:{fontSize:15,lineHeight:21,color:C.muted,textAlign:'center'},textStrong:{fontSize:15,fontWeight:'800',color:C.text},section:{gap:9},sectionTitle:{fontSize:19,fontWeight:'900',color:C.text},panel:{padding:14,borderRadius:18,borderWidth:1,borderColor:C.line,backgroundColor:C.panel,gap:12},modeRow:{flexDirection:'row',gap:10},modeCard:{flex:1,minWidth:0,padding:15,borderRadius:17,borderWidth:2,borderColor:C.line,backgroundColor:C.panel,gap:6},modeTitle:{fontSize:17,fontWeight:'900',color:C.text},selected:{borderColor:C.accent,backgroundColor:'#332E5C'},deckGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:9},deckCard:{minWidth:0,minHeight:88,padding:11,borderWidth:2,borderColor:C.line,borderRadius:16,backgroundColor:C.panel,flexDirection:'row',alignItems:'center',gap:8},deckName:{fontSize:14,fontWeight:'800',color:C.text,flexShrink:1},customInput:{minHeight:100,textAlignVertical:'top',padding:14,borderColor:C.line,borderWidth:1,borderRadius:12,backgroundColor:C.panel,color:C.text,fontSize:15},teamEdit:{flexDirection:'row',alignItems:'center',gap:8},editDot:{width:15,height:15,borderRadius:8},teamInput:{minHeight:48,flex:1,minWidth:0,paddingHorizontal:12,paddingVertical:9,borderRadius:12,backgroundColor:'#161932',borderColor:C.line,borderWidth:1,color:C.text,fontSize:16,fontWeight:'700'},choiceRow:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{minWidth:46,minHeight:44,borderWidth:1,borderColor:C.line,borderRadius:10,paddingHorizontal:10,paddingVertical:9,alignItems:'center',justifyContent:'center',backgroundColor:'#191B35'},choiceSelected:{borderColor:C.accent,backgroundColor:C.accent},choiceText:{color:C.muted,fontWeight:'800',fontSize:13},choiceTextSelected:{color:C.bg},toggle:{flexDirection:'row',alignItems:'center',gap:10,paddingBottom:2},toggleIcon:{width:42,height:42,borderRadius:12,backgroundColor:'#322D56',alignItems:'center',justifyContent:'center'},toggleCopy:{flex:1,minWidth:0,gap:2},button:{minHeight:50,borderRadius:15,paddingVertical:12,paddingHorizontal:16,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:9},primary:{backgroundColor:C.accent},secondary:{backgroundColor:'#30335A',borderWidth:1,borderColor:'#555A85'},danger:{backgroundColor:'#7E3548'},buttonLabel:{fontSize:16,fontWeight:'900',color:C.text,flexShrink:1,textAlign:'center'},primaryLabel:{color:C.bg},pressed:{opacity:.75},disabled:{opacity:.48},iconButton:{minWidth:44,minHeight:44,borderRadius:13,padding:8,backgroundColor:'#242544',alignItems:'center',justifyContent:'center'},footer:{paddingHorizontal:16,paddingTop:10,paddingBottom:10,borderTopWidth:1,borderColor:C.line,backgroundColor:C.bg,gap:6},footerNote:{textAlign:'center',fontSize:12,color:C.muted,fontWeight:'700'},notice:{color:C.bad,fontSize:13,textAlign:'center'},resumeRow:{flexDirection:'row',alignItems:'center',gap:12},turnHero:{borderWidth:2,borderRadius:24,backgroundColor:'#27294B',alignItems:'center',padding:25,gap:10},turnIcon:{width:77,height:77,borderRadius:23,alignItems:'center',justifyContent:'center'},teamHero:{fontSize:32,fontWeight:'900',color:C.text,textAlign:'center',letterSpacing:-.8},board:{borderRadius:18,borderWidth:1,borderColor:C.line,backgroundColor:C.panel,padding:8,gap:3},rankRow:{flexDirection:'row',minHeight:48,alignItems:'center',padding:8,gap:10},rankBadge:{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center'},rankNumber:{fontSize:17,fontWeight:'900',color:C.bg},rankPoints:{fontSize:23,fontWeight:'900',color:C.accent,...mono},resultHero:{alignItems:'center',gap:8,padding:16},bigScore:{fontSize:75,lineHeight:82,fontWeight:'900',color:C.accent,...mono},cardResult:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,paddingVertical:7,borderBottomWidth:1,borderColor:C.line},resultWord:{fontSize:15,fontWeight:'700',color:C.text,flex:1},calibrationHero:{alignItems:'center',paddingVertical:12,gap:10},calibrationRow:{flexDirection:'row',alignItems:'center',gap:10},
 gameBase:{backgroundColor:'#302D75'},gameGood:{backgroundColor:'#17664B'},gamePass:{backgroundColor:'#843647'},gameHeader:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:8,paddingVertical:4},gameTeam:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:6},gameTeamName:{fontSize:14,fontWeight:'800',color:C.text,flex:1,minWidth:0},teamDot:{width:9,height:9,borderRadius:5},gameTimer:{fontSize:22,fontWeight:'900',color:C.text,...mono},scorePill:{flexDirection:'row',gap:4,alignItems:'center',paddingHorizontal:8,paddingVertical:5,backgroundColor:'#181A3C88',borderRadius:12},scoreText:{color:C.text,fontSize:17,fontWeight:'900',...mono},progressTrack:{height:5,backgroundColor:'#19193388',marginHorizontal:10,borderRadius:5,overflow:'hidden'},progressFill:{height:'100%',borderRadius:5},gameCenter:{flex:1,minHeight:0,minWidth:0,alignItems:'center',justifyContent:'center',paddingHorizontal:12,paddingVertical:4,gap:3},gameEyebrow:{fontSize:12,fontWeight:'800',letterSpacing:1,color:'#E7E4FF',textAlign:'center'},wordBox:{flex:1,alignSelf:'stretch',minHeight:0,minWidth:0,justifyContent:'center',alignItems:'center',padding:3},gameWord:{width:'100%',maxHeight:'100%',fontWeight:'900',letterSpacing:-1.3,color:C.text,textAlign:'center',includeFontPadding:false},gameActions:{flexDirection:'row',gap:8,paddingHorizontal:9,paddingTop:4},gameAction:{flex:1,minHeight:44,paddingVertical:8},gameHint:{fontSize:11,lineHeight:15,color:'#EEEAFE',textAlign:'center',marginHorizontal:9,marginBottom:5,marginTop:4}
});
