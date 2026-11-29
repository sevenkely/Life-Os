const fs = require('node:fs')
const path = require('node:path')
const babel = require('./babel.cjs')
const dist = 'dist'
fs.mkdirSync(dist,{recursive:true})
fs.cpSync('public',dist,{recursive:true})
const definitions = []
const styles = new Set()
const visited = new Set()
function compile(file) {
 if(visited.has(file)) return
 visited.add(file)
 const input = fs.readFileSync(file,'utf8')
 const output = babel.transform(input,{filename:file,presets:['typescript',['react',{runtime:'classic'}]],plugins:['transform-modules-commonjs'],comments:false}).code
 const linked = output.replace(/require\("([^"]+)"\)/g,(_,source)=>{
  if(source.endsWith('.css')) {styles.add(source.replace(/^\.\//,'')); return 'undefined'}
  if(!source.startsWith('.')) return 'resolve('+JSON.stringify(source)+')'
  const target = path.posix.join(path.posix.dirname(file),source)
  const found = [target,target+'.ts',target+'.tsx'].find(f=>fs.existsSync(f))
  if(!found) throw new Error('Import introuvable '+source)
  compile(found)
  return 'resolve('+JSON.stringify(found)+')'
 })
 definitions.push('modules['+JSON.stringify(file)+']=function(exports){'+linked+'};')
}
compile('main.tsx')
const loader = `const modules={},loaded={react:window.React,'react-dom/client':window.ReactDOM,recharts:window.Recharts};
function resolve(id){if(!loaded[id]){loaded[id]={};modules[id](loaded[id])}return loaded[id]}`
fs.writeFileSync('dist/app.js','(()=>{'+loader+definitions.join('\n')+'resolve("main.tsx")})();')
fs.writeFileSync('dist/app.css',['public/vendor/button-tailwind.css',...styles].map(f=>fs.readFileSync(f,'utf8').replace(/@tailwind [^;]+;/g,'')).join('\n'))
let html = fs.readFileSync('index.html','utf8').replace('</head>','<link rel="stylesheet" href="./app.css"></head>')
const tags = ['vendor/react','vendor/react-dom','vendor/prop-types','vendor/recharts','app'].map(f=>'<script defer src="./'+f+'.js"></script>').join('')
fs.writeFileSync('dist/index.html',html.replace('<script type="module" src="./main.tsx"></script>',tags))
require('node:child_process').execFileSync(process.execPath,['scripts/cache.mjs'])
console.log('Life OS compilé avec '+visited.size+' modules.')
