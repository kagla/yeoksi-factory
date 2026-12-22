// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();

// 부품 골라 보기. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  // [이름, 거치는 기계, 도면 말고 알려주실 것, 더 걸리는 날]
  var PARTS = [['축', '선반', '끼울 상대 부품의 치수', 0], ['기어', '선반, 기어 절삭', '모듈과 잇수', 3], ['하우징', '머시닝센터', '기준으로 삼을 면', 2], ['플랜지', '선반, 머시닝센터', '볼트 구멍의 위치', 1]];
  var METALS = [['알루미늄', '색을 입힐지', 0], ['스테인리스', '304인지 316인지', 2], ['황동', '도금을 할지', 0], ['플라스틱', '쓰는 곳의 온도', 0]];
  // [수량, 검사하는 방법, 걸리는 날]. 날짜는 예시이니 실제에 맞게 고친다.
  var QTYS = [['1개', '도면의 치수를 모두 잽니다', 5], ['50개', '첫 부품은 모두, 나머지는 중요한 치수만 잽니다', 10], ['1,000개', '첫 부품을 확인하고 정한 개수마다 꺼내 잽니다', 25]];
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, now = [0, 0, 1], filled = '', boxes = [['part', PARTS], ['metal', METALS], ['qty', QTYS]];
  function draw() {
    var p = PARTS[now[0]], m = METALS[now[1]], q = QTYS[now[2]], flow = $('flow');
    boxes.forEach(function (b, k) { Array.prototype.forEach.call($(b[0]).children, function (el, i) { el.setAttribute('aria-pressed', String(i === now[k])); }); });
    flow.textContent = p[1].split(', ').concat('검사', '포장').join(' → ');
    $('test').textContent = q[1]; $('need').textContent = p[2] + ', ' + m[1]; $('days').textContent = '도면 확인 뒤 ' + (q[2] + p[3] + m[2]) + '일쯤 (예시)';
    if (scene) scene.set(now[0], now[1], now[2]);
  }
  boxes.forEach(function (b, k) { b[1].forEach(function (x, i) { var el = document.createElement('button'); el.type = 'button'; el.textContent = x[0]; el.addEventListener('click', function () { now[k] = i; draw(); }); $(b[0]).appendChild(el); }); });
  $('book').addEventListener('click', function () {
    var text = '부품: ' + PARTS[now[0]][0] + '\n재질: ' + METALS[now[1]][0] + '\n수량: ' + QTYS[now[2]][0] + '\n대략의 크기와 쓰는 곳: ';
    if (!message.value || message.value === filled) { message.value = filled = text; message.dispatchEvent(new Event('input', { bubbles: true })); }
    $('ask').scrollIntoView();
  });
  // 미리 채운 글에 크기와 쓰는 곳을 적지 않으면 보내지 않는다.
  function check() { message.setCustomValidity(/대략의 크기와 쓰는 곳:\s*$/.test(message.value) ? '대략의 크기와 쓰는 곳을 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(check); });
  $('pick').hidden = false; draw();   // 고르는 칸은 3D가 없어도 쓸 수 있다.
  function flat() { scene = null; root.classList.remove('d3'); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var font = document.fonts ? Promise.race([Promise.all([document.fonts.load('40px Gugi', canvas.dataset.sign + '선반기어절삭기머시닝센터검사출고'), document.fonts.load('700 40px "Pretendard Variable"', '작업순서점검표도면치수검사1톤')]).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { scene = all[0].start(canvas, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, sign: canvas.dataset.sign, onLost: flat }); draw(); canvas.classList.add('on'); }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 가격과 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  function drawMenu(items) {
    var box = document.getElementById('ct'), groups = {}; box.textContent = '';
    items.forEach(function (item) {
      var name = item.group || '가공', list = groups['$' + name];
      if (!list) { var one = add(box, 'article'); add(one, 'h3', name); list = groups['$' + name] = add(one, 'ul'); }
      var li = add(list, 'li'), price = item.soldout ? '지금은 받지 않습니다' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price;
      add(li, 'b', item.name); add(li, 'span', item.text, 'd'); add(li, 'span', price, 'p');
    });
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
