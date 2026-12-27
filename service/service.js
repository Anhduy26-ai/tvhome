// Dịch vụ mở app cho TV Home (chỉ dùng ES5 vì TizenBrew có thể chạy Node 4)
var http = require('http');

function reply(res, code, obj) {
  res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(obj));
}

// name: tên app để tìm trong tivi; ids: mã dự phòng
var APPS = {
  youtube: {name: /^youtube$/i, ids: ['111299001912']},
  netflix: {name: /^netflix$/i, ids: ['3201907018807', '11101200001']},
  fpt:     {name: /fpt\s*play/i, ids: []},
  tv:      {name: null, ids: ['org.tizen.tv-viewer']},
  mytv:    {name: /my\s*tv/i, ids: []},
  tv360:   {name: /tv\s*360/i, ids: []},
  browser: {name: /^(internet|web ?browser|trình duyệt)$/i, ids: ['org.tizen.browser']},
  spotify: {name: /spotify/i, ids: ['3201606009684', 'rJeHak5zRg.Spotify']},
  settings:{name: /^(settings|cài đặt)$/i, ids: ['org.tizen.setting', 'org.tizen.settings']}
};

function installed(done) {
  try { tizen.application.getAppsInfo(done, function () { done([]); }); }
  catch (e) { done([]); }
}

function launchRest(id, done) {
  var finished = false;
  function end(ok) { if (!finished) { finished = true; done(ok); } }
  var req = http.request({hostname: '127.0.0.1', port: 8001, method: 'POST',
    path: '/api/v2/applications/' + encodeURIComponent(id), headers: {'Content-Length': '0'}}, function (r) {
    r.resume();
    end(r.statusCode >= 200 && r.statusCode < 300);
  });
  req.on('error', function () { end(false); });
  req.setTimeout(6000, function () { req.abort(); end(false); });
  req.end();
}

function launchOne(id, done) {
  try {
    tizen.application.launch(id, function () { done(true); }, function () { launchRest(id, done); });
  } catch (e) { launchRest(id, done); }
}

function tryIds(ids, done) {
  if (!ids.length) return done(false);
  launchOne(ids[0], function (ok) { if (ok) done(true); else tryIds(ids.slice(1), done); });
}

http.createServer(function (req, res) {
  var m = req.url.match(/^\/launch\/([a-z0-9]+)/);
  if (m && APPS.hasOwnProperty(m[1])) {
    var app = APPS[m[1]];
    return installed(function (list) {
      var ids = [];
      for (var i = 0; i < list.length; i++) if (app.name && app.name.test(list[i].name)) ids.push(list[i].id);
      tryIds(ids.concat(app.ids), function (ok) {
        var all = [];
        if (!ok) for (var k = 0; k < list.length; k++) all.push(list[k].name + ' = ' + list[k].id);
        reply(res, 200, {ok: ok, found: ids, apps: all});
      });
    });
  }
  // Mở http://127.0.0.1:8101/apps để xem danh sách app đã cài
  if (req.url === '/apps') {
    return installed(function (list) {
      var out = [];
      for (var i = 0; i < list.length; i++) out.push({id: list[i].id, name: list[i].name});
      reply(res, 200, out);
    });
  }
  reply(res, 404, {ok: false});
}).on('error', function () {}).listen(8101, '127.0.0.1');
