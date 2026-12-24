import { isAvailable } from './validate.mjs';
import { productName } from './messages.mjs';
import { readFileSync } from 'node:fs';
const titles = JSON.parse(readFileSync(new URL('../content/share-titles.json',import.meta.url)));
export const tools = {
  docker:'Docker log formatter', cron:'Cron expression explainer', chmod:'Linux permissions calculator',
  sql:'SQL formatter', explain:'PostgreSQL plan visualizer', json:'JSON & YAML formatter'
};
export const languageTags = { en:'en_US','zh-Hans':'zh_CN','zh-Hant':'zh_TW',ja:'ja_JP',ko:'ko_KR',es:'es_ES',fr:'fr_FR',de:'de_DE' };
export const pageKey = route => route.split('/').filter(Boolean).at(-1) || 'lesstk';
export const pathForCard = (lang,key,kind) => '/assets/posters/'+lang.toLowerCase()+'/'+key+'-'+kind+'.jpg';
export function headline(lang,key,translate,app) {
  const lead = tools[key] ? translate(tools[key]) : titles[key]?.[lang];
  if (!lead) throw Error('Missing social title for '+key+' '+lang);
  const label = app ? productName(app, translate) : (['lesstk','privacy','support'].includes(key) ? 'lesstk' : 'Lesstk SSH');
  const title = app || key==='lesstk' ? label+' — '+lead : lead+' — '+label;
  const status = app && !isAvailable(app) ? translate(app.statusLabel) : '';
  return {label,lead,title,status,alt:[title,status].filter(Boolean).join(' · ')};
}
