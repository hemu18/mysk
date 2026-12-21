// Builds v2/dist/index.html: one self-contained page for publishing as a Claude artifact.
const fs = require('fs');
const path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const safe = (s, name) => { if (/<\/script/i.test(s)) throw new Error(name + ' contains a closing script tag'); return s; };

const testset = JSON.stringify(JSON.parse(read('evals/test-set.json'))).replace(/</g, '\\u003c');
const core = safe(read('src/core.js'), 'core.js');
const app = safe(read('src/app.js').replace('/*TESTSET*/', testset), 'app.js');
const html = read('src/page.html').replace('/*CORE*/', () => core).replace('/*APP*/', () => app);

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
console.log('Built dist/index.html', (html.length / 1024).toFixed(1) + ' KB');
