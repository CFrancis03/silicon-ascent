// Sends a snippet (argv[2], or a file path with @file) to driver.cjs and prints the result.
const fs = require('fs');
const http = require('http');
let code = process.argv[2] ?? '';
if (code.startsWith('@')) code = fs.readFileSync(code.slice(1), 'utf8');
const req = http.request({ host: 'localhost', port: 5499, method: 'POST' }, (res) => {
  let out = '';
  res.on('data', (c) => (out += c));
  res.on('end', () => console.log(out));
});
req.setTimeout(600000);
req.end(code);
