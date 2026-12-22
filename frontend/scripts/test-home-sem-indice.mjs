import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const home = readFileSync(new URL('../src/app/preview/page.tsx', import.meta.url), 'utf8');
const nav = readFileSync(new URL('../src/app/components/IndiceLinks.tsx', import.meta.url), 'utf8');
// Home (todos locales) e navegação global sem link para /indice
assert.doesNotMatch(home, /href="\/indice|\['\/indice/);
assert.doesNotMatch(nav, /href="\/indice/);
// Substitutos comerciais/ferramentas presentes
for (const href of ['/gerador-qr-code-avaliacao-google','/auditoria-gratuita','/calculadora-nota-google']) assert.match(home, new RegExp(href.replaceAll('/','\\/')));
console.log('home-sem-indice: ok');
