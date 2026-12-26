import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import reports from '../assets/web/report-engine.js';
import {normalizeDashboard} from './dashboard.mjs';
export async function exportReport(input,{format,detail='full',ids=null,rangeLabel='全部技能',browserModule,browserExecutable}={}){
 const report=reports.buildReport(normalizeDashboard(input),{ids,detail,rangeLabel});
 if(['html','md'].includes(format))return {...await reports.generate(report,format),report};
 if(!['png','pdf'].includes(format))throw Error('REPORT_FORMAT_REQUIRED');
 if(browserModule&&!path.isAbsolute(browserModule)||browserExecutable&&!path.isAbsolute(browserExecutable))throw Error('ABSOLUTE_BROWSER_PATH_REQUIRED');
 const require=createRequire(import.meta.url);let chromium;try{({chromium}=require(browserModule||'playwright'));}catch{throw Error('BROWSER_RUNTIME_REQUIRED_USE_HOST_BROWSER_OR_EXISTING_PLAYWRIGHT');}
 const browser=await chromium.launch({headless:true,...(browserExecutable?{executablePath:browserExecutable}:{})});
 try{
  const page=await browser.newPage();await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
  await page.addScriptTag({content:fs.readFileSync(fileURLToPath(new URL('../assets/web/binary.js',import.meta.url)),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(fileURLToPath(new URL('../assets/web/report-engine.js',import.meta.url)),'utf8')});
  const result=await page.evaluate(async({report,format})=>{const result=await globalThis.AcManagerReport.generate(report,format);const chunks=[];for(let i=0;i<result.bytes.length;i+=16384)chunks.push(String.fromCharCode(...result.bytes.subarray(i,i+16384)));return {base64:btoa(chunks.join('')),mime:result.mime,extension:result.extension,pages:result.pages,text_rendering:result.text_rendering};},{report,format});
  return {...result,bytes:Buffer.from(result.base64,'base64'),base64:undefined,report};
 }finally{await browser.close();}
}
async function main(){
 const args=process.argv.slice(2),o={};if(args.includes('--help')){console.log('node report-export.mjs --input ABS_JSON --output-dir ABS_DIR --format html|md|png|pdf [--detail brief|full] [--selection ABS_IDS_JSON] [--browser-module ABS_EXISTING_MODULE] [--browser-executable ABS_BROWSER]');return;}
 for(let i=0;i<args.length;i++){if(!['--input','--output-dir','--format','--detail','--selection','--browser-module','--browser-executable'].includes(args[i])||!args[i+1])throw Error('REPORT_ARGUMENT_REQUIRED');o[args[i].slice(2)]=args[++i];}
 for(const k of ['input','output-dir'])if(!path.isAbsolute(o[k]||''))throw Error('ABSOLUTE_REPORT_PATH_REQUIRED');
 for(const k of ['selection','browser-module','browser-executable'])if(o[k]&&!path.isAbsolute(o[k]))throw Error('ABSOLUTE_REPORT_PATH_REQUIRED');
 const read=p=>{if(fs.statSync(p).size>8388608)throw Error('REPORT_INPUT_SIZE_LIMIT');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));};
 if(!fs.statSync(o['output-dir']).isDirectory()||!['html','md','png','pdf'].includes(o.format)||o.detail&&!['brief','full'].includes(o.detail))throw Error('REPORT_OPTIONS_REQUIRED');
 const ids=o.selection?read(o.selection):null,result=await exportReport(read(o.input),{format:o.format,detail:o.detail||'full',ids,rangeLabel:ids?'已指定技能':'全部技能',browserModule:o['browser-module'],browserExecutable:o['browser-executable']});
 const output=path.join(o['output-dir'],'技能管理报告-'+Date.now().toString(36)+'.'+result.extension);fs.writeFileSync(output,result.bytes,{flag:'wx'});
 console.log(JSON.stringify({ok:true,output,format:o.format,pages:result.pages,skills:result.report.skill_count,bytes:result.bytes.length,text_rendering:result.text_rendering||'text',management_actions_submitted:false}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;});
