import assert from 'node:assert/strict'
import {openBrowser,until} from './browser.mjs'

const browser = await openBrowser()
const {send,js}=browser
const origin='http://localhost:4173/'
try {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('life-os.cloud.session',JSON.stringify({access_token:'mock-token',refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'00000000-0000-4000-8000-000000000001',email:'test@example.invalid'}}));
    window.__cloud={state:null,revision:0};
    const nativeFetch=window.fetch.bind(window);
    window.fetch=(url,options={})=>{
      if(!String(url).startsWith('https://ibhqobebswpspnwdeaix.supabase.co'))return nativeFetch(url,options);
      const path=String(url);
      if(path.includes('/life-coach'))return Promise.resolve(new Response(JSON.stringify({answer:'Commence par cinq minutes de revue.'}),{status:200}));
      if(path.includes('/life_os_states?'))return Promise.resolve(new Response(JSON.stringify(window.__cloud.state?[{state:window.__cloud.state,revision:window.__cloud.revision}]:[]),{status:200}));
      if(path.includes('/save_life_os_state')){const value=JSON.parse(options.body);if(value.expected_revision!==window.__cloud.revision)return Promise.resolve(new Response(JSON.stringify({message:'revision conflict'}),{status:409}));window.__cloud.state=value.next_state;window.__cloud.revision++;return Promise.resolve(new Response(String(window.__cloud.revision),{status:200}));}
      return Promise.reject(Error('Unexpected cloud request '+path));
    };
  `})
  await send('Page.navigate',{url:origin})
  await until(()=>js('!!document.querySelector(".hero")'),'dashboard connecté')
  assert.equal(await js('document.querySelector(".local").textContent.includes("Synchronisé")'),true)
  await js('location.hash="planning"')
  await until(()=>js('!!document.querySelector(".lm-tools button")'),'planning')
  await js('document.querySelector(".lm-tools button").click()')
  await until(()=>js('!!document.querySelector("dialog[open]")'),'formulaire')
  await js(`(()=>{const input=document.querySelector('dialog input:not([type])');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Action cloud');input.dispatchEvent(new Event('input',{bubbles:true}));})()`)
  await js('document.querySelector("dialog form").requestSubmit()')
  await until(()=>js('window.__cloud.state?.entries?.some(e=>e.title==="Action cloud")'),'écriture Supabase simulée')
  await js('location.hash="coach"')
  await until(()=>js('!!document.querySelector(".insights textarea")'),'coach')
  await js(`(()=>{const el=document.querySelector('.insights textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Comment agir ?');el.dispatchEvent(new Event('input',{bubbles:true}));})()`)
  await js('[...document.querySelectorAll(".insights button")].find(e=>e.textContent.includes("Interroger")).click()')
  await until(()=>js('document.querySelector(".coach-answer")?.textContent.includes("cinq minutes")'),'réponse coach')
  console.log('OK Connexion simulée, écriture cloud, coach Gemini via fonction')
} finally {await browser.close()}
