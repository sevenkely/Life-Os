import http from 'node:http'
import {spawn} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const base=fileURLToPath(new URL('../dist/',import.meta.url))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'}
http.createServer(async(req,res)=>{
 try{
 const route=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 const file=path.resolve(base,'.'+(route==='/'?'/index.html':route))
 if(!file.startsWith(base))throw Error()
 const body=await readFile(file)
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'})
 res.end(body)
 }catch{res.writeHead(404);res.end('Introuvable')}
}).on('error',error=>{
 console.error(error.code==='EADDRINUSE'?'Le port 4173 est déjà utilisé. Si Life OS est déjà ouvert, visite http://localhost:4173.':error.message)
 process.exitCode=1
}).listen(4173,'127.0.0.1',()=>{
 const url='http://localhost:4173'
 console.log('Life OS : '+url)
 if(process.argv.includes('--open')&&process.platform==='win32'){
   spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref()
 }
})
