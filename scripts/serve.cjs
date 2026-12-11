const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const files = {
  '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css',
  '/core.js': 'core.js', '/marble-browser.js': 'marble-browser.js', '/race-items.js': 'race-items.js', '/side-scroll.js': 'side-scroll.js', '/app.js': 'app.js'
};
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const port = Number(process.argv[2] || 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
const server = http.createServer((req,res) => {
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  const key = new URL(req.url,'http://localhost').pathname;
  if (!Object.hasOwn(files,key)) return res.writeHead(404).end('Not found');
  const name = files[key];
  fs.readFile(path.join(root,name), (err, body) => {
    if (err) return res.writeHead(500).end('Read failed');
    res.writeHead(200,{'Content-Type':types[path.extname(name)],'Content-Length':body.length});
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));