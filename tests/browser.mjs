import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

export async function until(callback, label, timeout=12000) {
  const end=Date.now()+timeout
  let last
  while(Date.now()<end){
    try { const result=await callback(); if(result) return result }
    catch(error){last=error}
    await delay(100)
  }
  throw Error('Délai dépassé : '+label+(last?' ('+last.message+')':''))
}

export async function openBrowser() {
  const exe=[process.env.LIFE_OS_BROWSER,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>x&&existsSync(x))
  if (!exe) throw Error('Définir LIFE_OS_BROWSER avec le chemin vers Chromium, Edge ou Chrome.')
  const dir=await mkdtemp(path.join(tmpdir(),'lifeos-test-'))
  const proc=spawn(exe,['--headless=new','--no-sandbox','--disable-crash-reporter','--disable-crashpad','--disable-gpu','--disable-software-rasterizer','--disable-gpu-sandbox',...(process.env.LIFE_OS_ISOLATED_QA?['--no-sandbox']:[]),'--disable-extensions','--no-first-run','--disable-background-networking','--remote-debugging-pipe','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore',process.env.LIFE_OS_DEBUG?'inherit':'ignore','pipe','pipe'],windowsHide:true})
  const requests=new Map(), errors=[]
  let id=0
  function receive(data){
    const msg=JSON.parse(data)
    if(msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text)
    const pending=requests.get(msg.id)
    if(pending){requests.delete(msg.id); msg.error?pending.reject(Error(msg.error.message)):pending.resolve(msg.result)}
  }
  let buffer='',sessionId
  proc.stdio[4].setEncoding('utf8').on('data',chunk=>{
    buffer+=chunk
    const packets=buffer.split('\0')
    buffer=packets.pop()
    packets.forEach(receive)
  })
  proc.on('exit',()=>{for(const r of requests.values())r.reject(Error('Le navigateur a quitté.'));requests.clear()})
  function send(method,params={}){
    const key=++id
    return new Promise((resolve,reject)=>{
      requests.set(key,{resolve,reject})
      const target=method.startsWith('Browser.')||method.startsWith('Target.')?undefined:sessionId
      proc.stdio[3].write(JSON.stringify({id:key,method,params,sessionId:target})+'\0')
    })
  }
  async function js(expression){
    const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
    if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text)
    return result.result.value
  }
  const {targetId}=await send('Target.createTarget',{url:'about:blank'})
  ;({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}))
  await send('Runtime.enable')
  await send('Page.enable')
  return {send,js,errors,dir,async close(){
    await Promise.race([send('Browser.close').catch(()=>{}),delay(800)])
    if(proc.exitCode===null) proc.kill()
    await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200}).catch(()=>{})
  }}
}
