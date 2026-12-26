import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {renderDashboard} from './dashboard.mjs';
import pageExport from '../assets/web/page-export.js';
const asset=name=>fs.readFileSync(fileURLToPath(new URL('../assets/web/'+name,import.meta.url)),'utf8');
export function validateSnapshot(s){
 if(s?.schema!=='ac.skills.page/1'||!Number.isInteger(s.skill_count)||s.skill_count<0||s.skill_count>300||!['fragment','html','markdown'].every(k=>typeof s[k]==='string'&&s[k].length<=8388608))throw Error('VIEW_SNAPSHOT_REQUIRED');
 for(const text of [s.fragment,s.html])if(/<(?:script|iframe|object|embed|link|base|form)\b|\son[a-z]+\s*=|javascript\s*:|(?:src|href)\s*=\s*["']?(?:https?:|\/\/)|url\(\s*["']?https?:/i.test(text))throw Error('VIEW_SNAPSHOT_ACTIVE_CONTENT');
 return s;
}
export async function exportView(input,{formats=['html'],snapshot=null,browserModule,browserExecutable}={}){
 if(!Array.isArray(formats)||!formats.length||formats.some(f=>!['html','md','png','pdf'].includes(f)))throw Error('VIEW_FORMAT_REQUIRED');
 if(snapshot){
  validateSnapshot(snapshot);
  // Input HTML is never the executable reader. Build only from validated model data.
  const {reading_html:discard,...safe}=snapshot;
  snapshot=safe;
  if(safe.reading_data){
   if(safe.reading_data.skills?.length!==safe.skill_count)throw Error('VIEW_COUNT_MISMATCH');
   if(formats.includes("html"))snapshot.reading_html=renderDashboard({...safe.reading_data,read_only:true});
  }
 }
 if(snapshot&&!formats.some(f=>['png','pdf'].includes(f)))return {snapshot,files:await pageExport.generate(snapshot,formats)};
 if(browserModule&&!path.isAbsolute(browserModule)||browserExecutable&&!path.isAbsolute(browserExecutable))throw Error('ABSOLUTE_BROWSER_PATH_REQUIRED');
 let chromium;try{({chromium}=createRequire(import.meta.url)(browserModule||'playwright'));}catch{throw Error('BROWSER_RUNTIME_REQUIRED_USE_EXISTING_HOST_TOOLS');}
 const browser=await chromium.launch({headless:true,...(browserExecutable?{executablePath:browserExecutable}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:1200}});await page.route('**/*',route=>route.abort());
  if(!snapshot){await page.setContent(renderDashboard(input,{standalone:true}));await page.waitForFunction(()=>typeof document.getElementById('skill-family')?.acExportView==='function');await page.waitForTimeout(300);snapshot=await page.evaluate(formats=>[...document.querySelectorAll('[id]')].find(e=>typeof e.acExportView==='function').acExportView(formats),formats);validateSnapshot(snapshot);}
  else{await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');for(const name of ['binary.js','vendor/html2canvas.min.js','page-export.js'])await page.addScriptTag({content:asset(name)});}
  const results=await page.evaluate(async({snapshot,formats})=>(await globalThis.AcManagerPageExport.generate(snapshot,formats)).map(f=>{const parts=[];for(let i=0;i<f.bytes.length;i+=16384)parts.push(String.fromCharCode(...f.bytes.subarray(i,i+16384)));return {...f,bytes:undefined,base64:btoa(parts.join(''))};}),{snapshot,formats});
  return {snapshot,files:results.map(f=>({...f,bytes:Buffer.from(f.base64,'base64'),base64:undefined}))};
 }finally{await browser.close();}
}
async function main(){
 const args=process.argv.slice(2),o={};if(args.includes('--help')){console.log('node view-export.mjs --snapshot ABS_JSON|--input ABS_JSON --output-dir ABS_DIR --formats html,md,png,pdf [--browser-module ABS_EXISTING_MODULE] [--browser-executable ABS_BROWSER]');return;}
 for(let i=0;i<args.length;i++){if(!['--input','--snapshot','--output-dir','--formats','--browser-module','--browser-executable'].includes(args[i])||!args[i+1])throw Error('VIEW_ARGUMENT_REQUIRED');o[args[i].slice(2)]=args[++i];}
 if(!!o.input===!!o.snapshot)throw Error('ONE_VIEW_INPUT_REQUIRED');for(const k of ['input','snapshot','output-dir','browser-module','browser-executable'])if(o[k]&&!path.isAbsolute(o[k]))throw Error('ABSOLUTE_VIEW_PATH_REQUIRED');
 if(!o['output-dir']||!fs.statSync(o['output-dir']).isDirectory())throw Error('OUTPUT_DIRECTORY_REQUIRED');const p=o.snapshot||o.input;if(fs.statSync(p).size>8388608)throw Error('VIEW_INPUT_SIZE_LIMIT');const data=JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
 const {files,snapshot}=await exportView(o.input?data:null,{snapshot:o.snapshot?data:null,formats:(o.formats||'html').split(','),browserModule:o['browser-module'],browserExecutable:o['browser-executable']});
 const outputs=files.map(f=>{const output=path.join(o['output-dir'],'技能管理报告-'+Date.now().toString(36)+'-'+f.format+'.'+f.extension);fs.writeFileSync(output,f.bytes,{flag:'wx'});return {format:f.format,output,bytes:f.bytes.length,pages:f.pages};});console.log(JSON.stringify({ok:true,skills:snapshot.skill_count,outputs,management_actions_submitted:false}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;});
