// Run the production launcher first, then node tests/smoke.mjs <localhost URL>.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {openBrowser,until} from './browser.mjs'

const url=new URL(process.argv[2]||'http://127.0.0.1:4173')
assert(['localhost','127.0.0.1'].includes(url.hostname),'Use a local test server')
const browser=await openBrowser()
const {send,js}=browser
const query=selector=>'document.querySelector('+JSON.stringify(selector)+')'
const wait=sel=>until(()=>js('!!'+query(sel)),sel)
const click=async sel=>{await wait(sel); await js(query(sel)+'.click()');await delay(90)}
async function button(text,scope='main'){
  const selector=JSON.stringify(scope+' button')
  const expression='[...document.querySelectorAll('+selector+')].find(e=>e.innerText.trim()==='+JSON.stringify(text)+' && !e.disabled)'
  await until(()=>js('!!('+expression+')'),text)
  await js('('+expression+').click()')
  await delay(80)
}
async function fill(sel,value){
  await wait(sel)
  await js(`(()=>{const el=${query(sel)};Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`)
  await delay(60)
}
async function go(page){
  await js('location.hash='+JSON.stringify(page))
  await until(()=>js('location.hash==='+JSON.stringify('#'+page)),'navigation')
  await delay(180)
}
async function create(page,title,kind){
  await go(page)
  await click('.lm-tools button')
  if(kind==='routine') await fill('dialog select','routine')
  await fill('dialog input:not([type])',title)
  await fill('dialog textarea','Contenu du test isolé')
  await button('Enregistrer','dialog')
  await until(()=>js('document.body.innerText.includes('+JSON.stringify(title)+')'),title)
}
async function db(){
  return js(`new Promise((resolve,reject)=>{const r=indexedDB.open('life-os',1);r.onsuccess=()=>{let d=r.result;let q=d.transaction('application').objectStore('application').get('state');q.onsuccess=()=>{resolve(q.result);d.close()};q.onerror=()=>reject(q.error)}})`)
}
async function imported(contents){
  await js(`(()=>{const transfer=new DataTransfer();transfer.items.add(new File([${JSON.stringify(contents)}],'backup.json',{type:'application/json'}));const el=document.querySelector('input[type=file]');el.files=transfer.files;el.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await delay(120)
}
try{
  await send('Page.navigate',{url:url.href})
  await wait('.heroBtn')
  if(process.env.LIFE_OS_SCREENSHOT){
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
    await delay(250)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    await writeFile(process.env.LIFE_OS_SCREENSHOT,Buffer.from(data,'base64'))
  }
  console.log('OK Tableau de bord vide')
  for(const page of ['planning','habit','journal','card','goal','thought']){
    await create(page,'Vérification '+page)
    if(['habit','goal','planning'].includes(page)) await click('.lm-check')
    if(page==='card'){await button('Afficher la réponse');await button('Mémorisé')}
  }
  await click('.lm-content button')
  await fill('dialog input','Première action')
  await button('Ajouter au planning','dialog')
  await create('planning','Routine de test','routine')
  let stored=await db()
  assert.equal(stored.entries.length,8)
  assert(stored.entries.find(e=>e.kind==='card').interval>0)
  assert(stored.entries.find(e=>e.kind==='habit').days.length===1)
  console.log('OK Planning, routine, habitude, journal, carte, objectif, pensée vers action')
  await go('focus'); await button('Démarrer la session')
  await send('Page.reload'); await wait('.insights');await delay(1200)
  await button('Terminer et enregistrer')
  assert((await db()).entries.some(e=>e.kind==='focus'&&e.interval>=1))
  await go('stats')
  for(const period of ['week','month']){
    await fill('.ins-controls select',period)
    await fill('.insights textarea','Bilan '+period)
    await button('Enregistrer le bilan')
  }
  assert.equal((await db()).entries.filter(e=>e.kind==='review').length,2)
  console.log('OK Chronomètre après recharge, bilans hebdomadaire et mensuel')
  await go('coach'); await wait('.coach-answer')
  await js(`window.qaFetch=window.fetch;window.fetch=async(url,options)=>{
    if(url!=='http://localhost:11434/api/generate')throw Error('Endpoint inattendu')
    window.qaQuestion=JSON.parse(options.body).prompt
    return Response.json({response:'Réponse simulée du service local'})
  }`)
  await fill('.insights input','modele-test')
  await fill('.insights textarea','Question de test')
  await button('Interroger le coach')
  assert.equal(await js('window.qaQuestion'),'Question de test')
  assert.match(await js(query('.coach-answer')+'.innerText'),/Réponse simulée/)
  await js("window.fetch=async()=>{throw Error('Hors connexion')}")
  await button('Interroger le coach')
  assert.match(await js(query('.coach-answer')+'.innerText'),/Connexion impossible/)
  await js('window.fetch=window.qaFetch')
  console.log('OK Coach avec réponse simulée et indisponibilité du service')
  await go('settings');await wait('.options')
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:browser.dir})
  await button('Exporter mes données')
  const filename=await until(async()=>(await readdir(browser.dir)).find(f=>f.endsWith('.json')&&/life/i.test(f)),'export JSON')
  const exported=JSON.parse(await readFile(path.join(browser.dir,filename),'utf8'))
  stored=await db()
  assert.deepEqual(exported,stored)
  await imported('{"version":-1}')
  await wait('[role=alert]')
  assert.deepEqual(await db(),stored)
  await imported(JSON.stringify({...exported,wake:'05:15'}))
  await button('Restaurer')
  assert.equal((await db()).wake,'05:15')
  await click('.theme')
  assert.notEqual((await db()).theme,stored.theme)
  console.log('OK Export, refus de fichier invalide, restauration et thème')
  await until(()=>js('!!navigator.serviceWorker.controller'),'service worker actif')
  await send('Network.enable')
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await send('Page.reload',{ignoreCache:false})
  await wait('.options')
  await go('journal'); await wait('.lm-content h3')
  await click('.lm-edit button')
  await fill('dialog input:not([type])','Journal hors ligne')
  await button('Enregistrer','dialog')
  assert((await db()).entries.some(e=>e.title==='Journal hors ligne'))
  await click('.lm-edit button:last-child');await button('Supprimer','dialog')
  assert(!(await db()).entries.some(e=>e.kind==='journal'))
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  for(const page of ['dashboard','planning','habit','journal','card','goal','thought','focus','stats','coach','settings']){
    await go(page)
    assert(await js('document.documentElement.scrollWidth<=innerWidth+1'),'Débordement mobile : '+page)
  }
  await click('.hamb');await button('Planning','nav');await wait('.lm-tools')
  assert.deepEqual(browser.errors,[])
  console.log('OK Mode hors ligne, modification, suppression et navigation mobile')
} finally {await browser.close()}
