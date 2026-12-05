const fs = require('fs');
const s = fs.readFileSync('E:/Client1/original/app.beauty.js', 'utf8');
const seen = new Set();
const out = [];
const regexes = [/`([^`]{1,500})`/g, /'([^'\\\n]{1,500})'/g, /"([^"\\\n]{1,500})"/g];
for (const re of regexes) {
  let m;
  while ((m = re.exec(s))) {
    if (/[\u0980-\u09FF]/.test(m[1])) {
      const t = m[1].replace(/\\n/g, ' ').trim();
      if (!seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
}
fs.writeFileSync('E:/Client1/captures/bengali-strings.txt', out.join('\n'), 'utf8');
console.log('count', out.length);
