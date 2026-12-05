/* maumm-install.js — 바로 설치 · 홈 화면에 추가 (maumm.org 앱 공용)
   - 안드로이드 크롬 · PC 크롬/엣지: [설치] 한 번이면 앱처럼 설치 (beforeinstallprompt)
   - 아이폰 · 아이패드 사파리: 공유(⬆️) → 홈 화면에 추가 안내
   - 카카오톡 · 문자 앱 안 브라우저: 크롬 · 사파리로 열도록 안내
   - 이미 설치해서 연 경우, 안드로이드 앱(APK) 안에서는 보이지 않아요
   window.MInstall.open() 으로 언제든 안내를 다시 열 수 있어요. */
(function () {
  'use strict';
  const me = document.currentScript || {};
  const APP = (me.dataset && me.dataset.app) || document.title || '앱';
  const COLOR = (me.dataset && me.dataset.color) || '#2F6B5E';
  const KEY = 'minstall-later:' + location.pathname;
  const ua = navigator.userAgent;
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const native = !!(window.NativeDoc || window.AdminAndroid || window.NUAndroid || window.DiaryAndroid || window.IeumAndroid) || /; wv\)/.test(ua);
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const iosSafari = ios && !/CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//.test(ua);
  const inApp = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp/i.test(ua);
  const android = /Android/.test(ua);
  let deferred = null, bar = null;

  const CSS = `.mi-bar{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147483000;background:#fff;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.18);padding:12px 12px 12px 14px;display:flex;gap:10px;align-items:center;font:14px/1.45 'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;color:#1B2623;max-width:520px;margin:0 auto;animation:mi-in .25s ease-out}
@keyframes mi-in{from{transform:translateY(-120%)}to{transform:none}}
.mi-bar .mi-i{font-size:26px}.mi-bar .mi-t{flex:1;min-width:0}.mi-bar b{display:block;font-size:15px}.mi-bar small{color:#5B6B66;font-size:12.5px}
.mi-bar button{border:0;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;min-height:40px}
.mi-go{background:${COLOR};color:#fff;padding:0 14px}.mi-x{background:transparent;color:#6B7A74;padding:0 8px;font-weight:500!important}
.mi-sheet{position:fixed;inset:0;z-index:2147483001;background:rgba(20,30,28,.45);display:flex;align-items:flex-end;justify-content:center;font:15px/1.6 'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;color:#1B2623}
.mi-sheet>div{background:#fff;border-radius:20px 20px 0 0;max-width:560px;width:100%;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px))}
.mi-sheet h3{margin:0 0 10px;font-size:18px}.mi-sheet ol{margin:0 0 14px;padding-left:22px}.mi-sheet li{margin:6px 0}.mi-sheet .k{display:inline-block;background:#EEF2F0;border-radius:6px;padding:0 6px;font-weight:700}
.mi-sheet button{width:100%;border:0;border-radius:14px;background:${COLOR};color:#fff;font:inherit;font-weight:700;min-height:48px;cursor:pointer}`;
  function css() { if (document.getElementById('mi-css')) return; const s = document.createElement('style'); s.id = 'mi-css'; s.textContent = CSS; document.head.appendChild(s); }
  function later() { try { return +localStorage.getItem(KEY) > Date.now(); } catch (e) { return false; } }
  function setLater(days) { try { localStorage.setItem(KEY, String(Date.now() + days * 864e5)); } catch (e) { /* */ } }
  function hideBar() { if (bar) { bar.remove(); bar = null; } }

  function guide() {
    css(); hideBar();
    let steps;
    if (inApp) steps = [`오른쪽 위(또는 아래) <span class="k">⋮</span> · <span class="k">…</span> 메뉴를 눌러요`, `<b>다른 브라우저로 열기</b>(크롬 · 사파리 · 삼성 인터넷)를 골라요`, `열린 브라우저에서 이 안내를 다시 따라 해 주세요`];
    else if (ios) steps = [`화면 아래(아이패드는 위) <span class="k">공유 ⬆️</span> 버튼을 눌러요`, `목록을 올려 <b>홈 화면에 추가</b>를 눌러요`, `오른쪽 위 <b>추가</b>를 누르면 홈 화면에 <b>${esc(APP)}</b> 아이콘이 생겨요`];
    else if (android) steps = [`오른쪽 위 <span class="k">⋮</span> 메뉴를 눌러요`, `<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요`, `<b>설치</b>를 누르면 홈 화면에 <b>${esc(APP)}</b> 아이콘이 생겨요`];
    else steps = [`주소창 오른쪽의 <span class="k">설치 ⊕</span> 아이콘을 누르거나`, `메뉴 <span class="k">⋮</span> → <b>앱 설치</b> (엣지: <b>앱 → 이 사이트를 앱으로 설치</b>)`, `바탕화면 · 시작 메뉴에서 <b>${esc(APP)}</b>를 바로 열 수 있어요`];
    const sh = document.createElement('div'); sh.className = 'mi-sheet';
    sh.innerHTML = `<div role="dialog" aria-label="홈 화면에 추가"><h3>📲 ${esc(APP)} 홈 화면에 추가</h3><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><p style="margin:0 0 12px;color:#5B6B66;font-size:13px">설치해도 데이터는 그대로예요. 앱처럼 전체 화면으로 열리고, 주소를 다시 찾지 않아도 돼요.</p><button type="button">알겠어요</button></div>`;
    sh.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === sh || e.target.tagName === 'BUTTON') sh.remove(); });
    document.body.appendChild(sh);
  }
  async function install() {
    if (deferred) { const d = deferred; deferred = null; hideBar(); try { d.prompt(); const r = await d.userChoice; if (r && r.outcome === 'dismissed') setLater(7); } catch (e) { guide(); } return; }
    guide();
  }
  function showBar() {
    if (bar || standalone() || native || later() || !document.body) return;
    css(); bar = document.createElement('div'); bar.className = 'mi-bar';
    const can = !!deferred;
    bar.innerHTML = `<span class="mi-i">📲</span><span class="mi-t"><b>${esc(APP)} ${can ? '바로 설치' : '홈 화면에 추가'}</b><small>${inApp ? '이 화면에서는 설치가 안 돼요 — 크롬 · 사파리로 열어 주세요' : can ? '버튼 한 번이면 앱처럼 설치돼요' : iosSafari ? '공유 ⬆️ → 홈 화면에 추가로 앱처럼 써요' : '앱처럼 홈 화면에서 바로 열 수 있어요'}</small></span><button type="button" class="mi-go">${can ? '설치' : '방법 보기'}</button><button type="button" class="mi-x" aria-label="다음에">다음에</button>`;
    bar.addEventListener('click', (e) => e.stopPropagation());
    bar.querySelector('.mi-go').onclick = install;
    bar.querySelector('.mi-x').onclick = () => { setLater(14); hideBar(); };
    document.body.appendChild(bar);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; hideBar(); setTimeout(showBar, 1200); });
  window.addEventListener('appinstalled', () => { deferred = null; hideBar(); setLater(3650); });
  // 설치 신호가 없어도(아이폰 · 앱 안 브라우저 등) 잠시 뒤 한 번 안내해요
  window.addEventListener('load', () => setTimeout(() => { if (!deferred) showBar(); }, 4000));

  window.MInstall = {
    open: install,
    canInstall: () => !!deferred,
    installed: () => standalone() || native,
    // 설정 화면 등에 넣을 버튼 HTML (누르면 MInstall.open())
    button: (cls) => (standalone() || native) ? '' : `<button type="button" class="${cls || ''}" onclick="MInstall.open()">📲 ${deferred ? '바로 설치' : '홈 화면에 추가'}</button>`,
  };
})();
