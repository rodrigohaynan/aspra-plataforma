import test from 'node:test';
import assert from 'node:assert/strict';
import {htmlPreview} from '../netlify/functions/compartilhamento.mjs';
import {settings} from '../netlify/generated/compartilhamento.mjs';
test('miniatura individual substitui a institucional e escapa texto',()=>{
const origin='https://aspra-plataforma.netlify.app';
const img='https://example.org/foto.jpg?a=1&b=2';
const html=htmlPreview(settings.template,{titulo:'Notícia <teste> & ASPRA',descricao:'Benefício "especial"',img,url:origin+'/noticias/teste',tipo:'article',origin});
assert.equal((html.match(/property="og:image"/g)||[]).length,1);
assert.match(html,/foto\.jpg\?a=1&amp;b=2/);
assert.match(html,/Notícia &lt;teste&gt; &amp; ASPRA/);
assert.match(html,/property="og:type" content="article"/);
assert.match(html,/id="root"/);
assert.doesNotMatch(html,/property="og:image" content="brand\//);
});
