import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=f=>readFileSync(f,'utf8')
const code="'use strict';\n"+read('core.mjs').replace(/^export /gm,'')+'\n'+read('dashboard.js')
const digest=createHash('sha256').update(code).digest('base64')
mkdirSync('web',{recursive:true})
writeFileSync('web/index.html',read('template.html').replace('__HASH__',digest).replace('__APP__',()=>code))
