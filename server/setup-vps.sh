# MoonPay Orbit leaderboard: paste ALL of this into your VPS terminal after: ssh ubuntu@150.109.24.35
sudo apt-get update -y && sudo apt-get install -y nodejs curl
mkdir -p ~/orbit-lb
cat > ~/orbit-lb/server.js <<'ORBIT_EOF'
// MoonPay Orbit leaderboard — tiny server, no dependencies.
// Run: node server.js   (listens on port 8787, stores scores in scores.json next to this file)
var http = require('http');
var fs = require('fs');
var path = require('path');

var PORT = process.env.PORT || 8787;
var FILE = path.join(__dirname, 'scores.json');
var MAX_SCORE = 30000;          // far above what a 60-second run can reach
var COOLDOWN_MS = 10000;        // one submit per IP every 10 seconds

var db = {};
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { db = {}; }
var saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
    fs.writeFile(FILE + '.tmp', JSON.stringify(db), function (err) {
      if (!err) fs.rename(FILE + '.tmp', FILE, function () {});
    });
  }, 500);
}

function ranked() {
  return Object.keys(db).map(function (k) { return db[k]; })
    .sort(function (a, b) { return b.s - a.s || a.t - b.t; });
}

var lastHit = {};
function send(res, code, obj) {
  res.writeHead(code, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type'
  });
  res.end(JSON.stringify(obj));
}

http.createServer(function (req, res) {
  var url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});

  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true, players: Object.keys(db).length });

  if (req.method === 'GET' && url.pathname === '/top') {
    var limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit'), 10) || 10));
    return send(res, 200, { ok: true, top: ranked().slice(0, limit).map(function (r) { return { u: r.u, s: r.s }; }) });
  }

  if (req.method === 'POST' && url.pathname === '/score') {
    var ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    var now = Date.now();
    if (lastHit[ip] && now - lastHit[ip] < COOLDOWN_MS) return send(res, 429, { ok: false, error: 'Slow down a little, then submit again.' });
    var body = '';
    req.on('data', function (c) { body += c; if (body.length > 2048) req.destroy(); });
    req.on('end', function () {
      var d;
      try { d = JSON.parse(body); } catch (e) { return send(res, 400, { ok: false, error: 'Bad request.' }); }
      var u = String(d.u || '').replace(/^@/, '');
      var s = Number(d.s);
      if (!/^[A-Za-z0-9_]{1,15}$/.test(u)) return send(res, 400, { ok: false, error: 'That username does not look like an X handle.' });
      if (!isFinite(s) || s < 0 || s > MAX_SCORE || s % 100 !== 0) return send(res, 400, { ok: false, error: 'That score could not be accepted.' });
      lastHit[ip] = now;
      var key = u.toLowerCase();
      var prev = db[key];
      if (!prev || s > prev.s) db[key] = { u: u, s: s, t: now };
      else if (prev.u !== u) prev.u = u;
      save();
      var list = ranked();
      var rank = 1;
      for (var i = 0; i < list.length; i++) if (list[i].u.toLowerCase() === key) { rank = i + 1; break; }
      send(res, 200, { ok: true, rank: rank, best: db[key].s });
    });
    return;
  }

  send(res, 404, { ok: false, error: 'Not found.' });
}).listen(PORT, function () { console.log('MoonPay Orbit leaderboard on port ' + PORT); });
ORBIT_EOF
sudo tee /etc/systemd/system/orbit-lb.service >/dev/null <<SVC_EOF
[Unit]
Description=MoonPay Orbit leaderboard
After=network.target

[Service]
User=$USER
WorkingDirectory=$HOME/orbit-lb
ExecStart=$(command -v node) $HOME/orbit-lb/server.js
Restart=always

[Install]
WantedBy=multi-user.target
SVC_EOF
sudo systemctl daemon-reload && sudo systemctl enable --now orbit-lb
if sudo ufw status | grep -q "Status: active"; then sudo ufw allow 8787/tcp; fi
sleep 1 && curl -s http://localhost:8787/health && echo && echo "DONE: leaderboard is running"
