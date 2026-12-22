import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../client/i18n.js', import.meta.url), 'utf8');
function environment() {
  const values = new Map(), elements = [];
  let notify;
  const element = (ignored = false) => {
    const attrs = new Map(), events = {};
    const el = {nodeType:1, dataset:{}, children:[], parentNode:null, textContent:'',
      closest() { return ignored || this.dataset.noTranslate !== undefined || attrs.get('translate') === 'no' ? this : null; },
      setAttribute(k,v) { attrs.set(k,v); }, getAttribute(k) { return attrs.get(k); },
      hasAttribute(k) { return attrs.has(k); }, addEventListener(k,fn) { events[k]=fn; },
      click() { events.click?.(); }, querySelectorAll() { return []; }};
    elements.push(el); return el;
  };
  const body = element(), text = {nodeType:3,nodeValue:'সেটিংস',parentNode:body,parentElement:body};
  body.children.push(text);
  const document = {body, documentElement:{lang:''}, title:'',
    createTreeWalker(root) { let i=0; return {nextNode:()=>root.children?.[i++] || null}; },
    querySelectorAll(selector) { return selector === '[data-language-toggle]' ? elements.filter(e=>e.dataset.languageToggle !== undefined) : []; }};
  class Canvas { fillText(s) { return s; } strokeText(s) { return s; } measureText(s) { return s; } }
  class Observer { constructor(fn) { notify=fn; } observe() {} }
  const context = {document, MutationObserver:Observer, CanvasRenderingContext2D:Canvas,
    localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}};
  vm.runInNewContext(source, context);
  return {lang:context.GuliLang, document, text, element, Canvas, values, notify:records=>notify(records)};
}

test('language toggles, persists and restores text and canvas labels', () => {
  const e=environment(), button=e.element();
  e.lang.bindToggle(button);
  assert.equal(button.textContent,'EN');
  button.click();
  assert.equal(e.text.nodeValue,'Settings');
  assert.equal(e.document.documentElement.lang,'en');
  assert.equal(e.values.get('guli.lang'),'en');
  assert.equal(button.textContent,'বাংলা');
  assert.equal(new e.Canvas().fillText('সেটিংস'),'Settings');
  assert.equal(e.lang.t('ধাপ ২ / ৪'),'Step 2 / 4');
  button.click();
  assert.equal(e.text.nodeValue,'সেটিংস');
  assert.equal(button.textContent,'EN');
});

test('new text is translated and player-owned text is preserved', () => {
  const e=environment(); e.lang.set('en');
  const dynamic={nodeType:3,nodeValue:'চালু',parentNode:e.document.body,parentElement:e.document.body};
  const name=e.element(true);
  const raw={nodeType:3,nodeValue:'নীলা',parentNode:name,parentElement:name};
  e.notify([{type:'childList',addedNodes:[dynamic,raw]}]);
  assert.equal(dynamic.nodeValue,'On');
  assert.equal(raw.nodeValue,'নীলা');
});
