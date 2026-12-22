// Joins index.html and js/ into leak-simulator.html, a single file people can download.
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
const html = read('index.html').replace(/<script src="(js\/\w+\.js)"><\/script>/g, (_, f) => { n++; return '<script>\n' + read(f).replace(/<\/script/gi, '<\\/script') + '</script>'; });
fs.writeFileSync(path.join(__dirname, 'leak-simulator.html'), html);
console.log(`leak-simulator.html: ${n} scripts, ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
