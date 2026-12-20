import { chmod, cron, docker } from './ssh-ops.mjs';
import { explain, json, sql } from './ssh-data.mjs';

const form = document.querySelector('.ssh-desk');
const byId = id => document.getElementById(id);
const input = byId('input'), output = byId('output'), copy = byId('copy'), notice = byId('notice');
const format = byId('format');
const transform = { chmod, cron, docker, explain, json, sql }[form.dataset.tool];

function reset(message='') {
  output.value = '';
  output.removeAttribute('aria-invalid');
  input.removeAttribute('aria-invalid');
  copy.disabled = true;
  notice.textContent = message;
}
function run() {
  reset();
  try {
    output.value = format ? transform(input.value,format.value) : transform(input.value);
    copy.disabled = false;
    notice.textContent = 'Ready';
  } catch (e) {
    input.setAttribute('aria-invalid','true');
    output.setAttribute('aria-invalid','true');
    output.value = e.message;
    notice.textContent = 'Check input';
  }
}
input.addEventListener('input',()=>reset('Edited'));
input.addEventListener('keydown',e=>{
  if ((e.metaKey || e.ctrlKey) && e.key==='Enter') { e.preventDefault(); run(); }
});
format?.addEventListener('change',run);
byId('clear').addEventListener('click',()=>{input.value='';reset();input.focus()});
byId('sample').addEventListener('click',()=>{input.value=input.defaultValue;run()});
copy.addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText(output.value);
    notice.textContent='Copied';
  } catch {
    output.focus();
    output.select();
    notice.textContent='Copy selection';
  }
});
form.addEventListener('submit',e=>{e.preventDefault();run()});
byId('run').disabled = false;
run();
