import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
const base = 'dist'
function walk(dir) {
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(dir,f.name)):[path.join(dir,f.name)])
}
const files = walk(base).filter(f=>!f.endsWith('sw.js'))
const hash = createHash('sha256')
for(const file of files) hash.update(file).update(fs.readFileSync(file))
const assets = files.map(f=>'./'+path.relative(base,f).split(path.sep).join('/'))
fs.writeFileSync('dist/sw.js',`
const prefix='life-os-'+registration.scope+'-'
const name=prefix+'${hash.digest('hex').slice(0,16)}'
self.addEventListener('install', event=>event.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(assets)}))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return
 event.respondWith(caches.open(name).then(async cache=>{
   if(event.request.mode==='navigate')return await cache.match('./index.html')||fetch(event.request)
   return await cache.match(event.request)||fetch(event.request)
 }))
})`)
