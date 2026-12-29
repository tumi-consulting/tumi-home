/* 투미홈피 PWA 설치 버튼 + 기종별 안내 (2026-12-28, 2차: 헤더 알약 버튼으로 이동)
   - 상단 헤더(≡ 왼쪽) 컴팩트 알약 '📲 홈에 추가' — pwa-install.js가 로드되는 전 공개 페이지에 자동 주입
   - 안드로이드 크롬: beforeinstallprompt → 버튼 한 번에 설치 창
   - 아이폰 사파리: 공유 버튼 → '홈 화면에 추가' 2단계 안내 모달
   - 카카오톡 인앱 브라우저: 외부 브라우저(크롬/사파리)로 열기 안내 모달
   - 홈 화면 앱(standalone)으로 열린 경우 자동 숨김
   - 드로어가 없는 페이지(구역 분석 글)에는 햄버거 메뉴 + 드로어를 자동 생성해 버튼을 넣음 */
(function () {
  'use strict';

  var LABEL = '📱 홈 화면에 투미홈피 추가';
  var UA = navigator.userAgent || '';
  var IS_KAKAO = /KAKAOTALK/i.test(UA);
  var IS_ANDROID = /Android/i.test(UA);
  var IS_IOS = /iPad|iPhone|iPod/.test(UA) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var deferredPrompt = null;
  var installed = false;
  var modalEl = null;

  /* ---------------------------------------------------------------
     CSS (공통 버튼 · 홈 한 줄 버튼 · 자동 드로어 · 안내 모달)
     --------------------------------------------------------------- */
  var CSS = [
    /* 설치 버튼 (드로어 안 공통) */
    '.pwa-install-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;box-sizing:border-box;margin:6px 0 0;padding:13px 12px;border:1px solid rgba(232,106,23,.55);border-radius:12px;background:#FFF6EE;color:#0F1B2D;font-family:inherit;font-size:15px;font-weight:800;letter-spacing:-.02em;line-height:1.35;word-break:keep-all;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
    '.pwa-install-btn:active{background:#FFE9D6;}',
    '.pwa-install-btn:focus-visible{outline:2px solid #E86A17;outline-offset:2px;}',
    /* 상단 헤더 · ≡ 왼쪽 컴팩트 알약 버튼 (전 공개 페이지 자동 주입) */
    '.pwa-header-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;width:auto;max-width:none;box-sizing:border-box;margin:0;padding:7px 12px;border:1px solid rgba(232,106,23,.55);border-radius:999px;background:#FFFFFF;color:#0F1B2D;font-family:inherit;font-size:13px;font-weight:800;letter-spacing:-.02em;line-height:1.2;white-space:nowrap;flex:0 0 auto;box-shadow:0 2px 8px rgba(15,27,45,.05);cursor:pointer;-webkit-tap-highlight-color:transparent;}',
    '.pwa-header-btn:active{background:#FFF3E7;}',
    '.pwa-header-btn:focus-visible{outline:2px solid #E86A17;outline-offset:2px;}',
    /* ≡(햄버거)는 버튼 바로 옆에 붙이고, 남는 공간은 버튼 쪽으로 밀어붙임 */
    '.pwa-header-btn + .menu-toggle,.pwa-header-btn + .pwa-menu-toggle{margin-left:0;}',
    '.m-back + .pwa-header-btn{margin-left:0;}',
    /* 1001~1140px: 가로 메뉴(gnb)와 버튼이 같이 들어가지 않아 겹침 방지 — 이 구간은 햄버거 메뉴로 */
    '@media (max-width:1140px){',
    '  .site-header .gnb{display:none !important;}',
    '  .site-header .menu-toggle{display:inline-flex !important;}',
    '  .site-header .m-back{display:inline-flex;}',
    '  .pwa-menu-toggle{display:inline-flex !important;}',
    '  .pwa-header-btn{margin-left:auto;}',
    '  .m-back + .pwa-header-btn{margin-left:0;}',
    '}',
    /* 넓은 화면: 가로 메뉴 간격을 살짝 조여 버튼이 헤더 안에 여유롭게 (가장 긴 메뉴 페이지가 1440에서도 45px+ 여유) */
    '@media (min-width:1141px){',
    '  .site-header .gnb{gap:20px;}',
    '}',
    /* 좁은 폰: 로고·버튼·햄버거가 한 줄에 여유 있게 */
    '@media (max-width:400px){',
    '  .pwa-header-btn{padding:6px 9px;font-size:12.5px;gap:4px;}',
    '}',
    /* standalone(홈 화면 앱)으로 열린 경우 자동 숨김 */
    '@media (display-mode: standalone){.pwa-home-strip,.pwa-install-btn{display:none !important;}}',
    'html.pwa-is-standalone .pwa-home-strip,html.pwa-is-standalone .pwa-install-btn{display:none !important;}',
    /* 자동 생성 햄버거 + 드로어 (드로어가 없는 글 페이지 전용) */
    '.pwa-menu-toggle{display:none;width:42px;height:42px;margin:0;padding:0;border:1px solid var(--line-strong,#D6D2C8);background:var(--surface,#FFFFFF);border-radius:12px;cursor:pointer;align-items:center;justify-content:center;flex:0 0 auto;-webkit-tap-highlight-color:transparent;}',
    '.pwa-menu-toggle .pwa-bars{position:relative;display:block;width:18px;height:12px;}',
    '.pwa-menu-toggle .pwa-bars span{position:absolute;left:0;width:18px;height:2px;background:var(--navy,#131C2B);border-radius:2px;transition:transform .2s ease,opacity .15s ease,top .2s ease;}',
    '.pwa-menu-toggle .pwa-bars span:nth-child(1){top:0;}',
    '.pwa-menu-toggle .pwa-bars span:nth-child(2){top:5px;}',
    '.pwa-menu-toggle .pwa-bars span:nth-child(3){top:10px;}',
    'body.pwa-drawer-open .pwa-menu-toggle .pwa-bars span:nth-child(1){top:5px;transform:rotate(45deg);}',
    'body.pwa-drawer-open .pwa-menu-toggle .pwa-bars span:nth-child(2){opacity:0;}',
    'body.pwa-drawer-open .pwa-menu-toggle .pwa-bars span:nth-child(3){top:5px;transform:rotate(-45deg);}',
    '.pwa-drawer-backdrop{position:fixed;inset:0;background:rgba(15,27,45,.45);opacity:0;pointer-events:none;transition:opacity .22s ease;z-index:75;}',
    '.pwa-drawer-backdrop[hidden]{display:none;}',
    '.pwa-drawer{position:fixed;top:0;right:0;bottom:0;width:min(86vw,340px);box-sizing:border-box;background:#FFFFFF;border-left:1px solid var(--line,#E6E3DC);transform:translateX(102%);visibility:hidden;transition:transform .26s cubic-bezier(.22,.61,.36,1),visibility 0s linear .26s;z-index:80;display:flex;flex-direction:column;padding:0 0 calc(20px + env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain;}',
    'body.pwa-drawer-open .pwa-drawer-backdrop{opacity:1;pointer-events:auto;}',
    'body.pwa-drawer-open .pwa-drawer{transform:translateX(0);visibility:visible;transition:transform .26s cubic-bezier(.22,.61,.36,1),visibility 0s linear 0s;}',
    'body.pwa-drawer-open{overflow:hidden;}',
    '.pwa-drawer-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid var(--line,#E6E3DC);}',
    '.pwa-drawer-brand{display:inline-flex;align-items:center;gap:9px;font-weight:800;font-size:17px;letter-spacing:-.035em;color:#0F1B2D;text-decoration:none;}',
    '.pwa-drawer-brand img{width:36px;height:36px;display:block;}',
    '.pwa-drawer-close{width:40px;height:40px;border:1px solid var(--line-strong,#D6D2C8);background:#F8F7F4;border-radius:10px;font-size:18px;line-height:1;cursor:pointer;}',
    '.pwa-drawer-nav{padding:12px 12px 0;display:grid;gap:2px;}',
    '.pwa-drawer-nav a{display:flex;align-items:center;justify-content:space-between;padding:13px 12px;border-radius:12px;font-size:16.5px;font-weight:700;letter-spacing:-.02em;color:var(--navy,#131C2B);text-decoration:none;}',
    '.pwa-drawer-nav a small{font-size:11.5px;font-weight:600;color:var(--muted-2,#8A909C);}',
    '.pwa-drawer-nav a:active{background:#F8F7F4;}',
    '.pwa-drawer-foot{margin-top:auto;padding:18px 20px 0;display:grid;gap:10px;}',
    '.pwa-drawer-label{font-size:12px;font-weight:600;color:var(--muted-2,#8A909C);}',
    '.pwa-drawer-foot a{display:flex;align-items:center;justify-content:center;border:1px solid var(--line-strong,#D6D2C8);border-radius:12px;padding:13px 16px;font-size:15px;font-weight:700;color:var(--navy,#131C2B);text-decoration:none;background:#FFFFFF;}',
    '.pwa-drawer-foot a.pwa-kakao{background:#FEE500;border-color:#FEE500;color:#191919;font-weight:800;}',
    /* 안내 모달 */
    'body.pwa-modal-open{overflow:hidden;}',
    '.pwa-modal-backdrop{position:fixed;inset:0;z-index:400;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:20px 16px calc(20px + env(safe-area-inset-bottom));background:rgba(15,27,45,.55);opacity:0;transition:opacity .18s ease;}',
    '.pwa-modal-backdrop[hidden]{display:none;}',
    '.pwa-modal-backdrop.pwa-modal-in{opacity:1;}',
    '.pwa-modal{position:relative;box-sizing:border-box;width:100%;max-width:360px;max-height:calc(100vh - 48px);overflow-y:auto;background:#FAF8F4;color:#0F1B2D;border-radius:20px;padding:24px 20px 18px;box-shadow:0 24px 60px rgba(15,27,45,.32);word-break:keep-all;font-family:"Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;line-height:1.5;letter-spacing:-.01em;transform:translateY(10px);transition:transform .2s ease;}',
    '.pwa-modal-backdrop.pwa-modal-in .pwa-modal{transform:translateY(0);}',
    '.pwa-modal-x{position:absolute;top:10px;right:10px;width:38px;height:38px;border:0;border-radius:10px;background:transparent;color:#5E6470;font-size:20px;line-height:1;cursor:pointer;}',
    '.pwa-modal-kicker{display:block;margin:0 30px 6px 0;font-size:14px;font-weight:800;color:#E86A17;}',
    '.pwa-modal-title{margin:0 0 8px;font-size:21px;font-weight:800;letter-spacing:-.04em;line-height:1.3;color:#0F1B2D;}',
    '.pwa-modal-lead{margin:0 0 16px;font-size:15px;line-height:1.6;font-weight:500;color:#3B4657;}',
    '.pwa-steps{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:10px;}',
    '.pwa-steps li{display:flex;align-items:center;gap:11px;background:#FFFFFF;border:1px solid #E9E3D8;border-radius:14px;padding:13px 14px;font-size:15px;line-height:1.5;font-weight:600;color:#0F1B2D;}',
    '.pwa-steps li.pwa-step-sep{background:none;border:0;padding:0;justify-content:center;color:#E86A17;font-size:18px;font-weight:800;line-height:1;}',
    '.pwa-step-num{flex:0 0 auto;width:26px;height:26px;border-radius:50%;background:#E86A17;color:#FFFFFF;font-size:14px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;}',
    '.pwa-step-text{flex:1 1 auto;min-width:0;}',
    '.pwa-step-text b{font-weight:800;color:#0F1B2D;}',
    '.pwa-share-ico{flex:0 0 auto;width:40px;height:40px;border-radius:11px;background:#FAF8F4;border:1px solid #E9E3D8;color:#0F1B2D;display:inline-flex;align-items:center;justify-content:center;}',
    '.pwa-modal-cta{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;padding:15px 16px;border-radius:14px;background:#E86A17;color:#FFFFFF !important;font-size:16px;font-weight:800;text-decoration:none;margin-bottom:10px;box-shadow:0 8px 20px rgba(232,106,23,.28);}',
    '.pwa-modal-cta:active{background:#D35F12;}',
    '.pwa-modal-close{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:1px solid #D9D3C7;background:#FFFFFF;color:#0F1B2D;font-size:16px;font-weight:800;cursor:pointer;}',
    '.pwa-modal-close:active{background:#F1EDE5;}',
    '.pwa-modal-note{margin:12px 0 0;font-size:14px;line-height:1.55;color:#5E6470;}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById('pwa-install-style')) return;
    var st = document.createElement('style');
    st.id = 'pwa-install-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) {}
    if (navigator.standalone === true) return true;
    if (document.referrer && document.referrer.indexOf('android-app://') === 0) return true;
    return false;
  }

  function hideAll() {
    installed = true;
    document.documentElement.classList.add('pwa-is-standalone');
    var els = document.querySelectorAll('.pwa-install-btn, .pwa-home-strip');
    for (var i = 0; i < els.length; i++) {
      els[i].setAttribute('hidden', 'hidden');
      els[i].style.display = 'none';
    }
  }

  /* 드로어가 없는 공개 글 페이지(구역 분석 글)용 햄버거 + 드로어 자동 생성 */
  function buildAutoDrawer() {
    var existing = document.getElementById('pwaDrawer');
    if (existing) return existing;

    var headerNav = document.querySelector('.site-header .nav') ||
      document.querySelector('header .nav') || document.querySelector('header');
    if (!headerNav) return null;

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'pwa-menu-toggle';
    toggle.id = 'pwaMenuToggle';
    toggle.setAttribute('aria-label', '메뉴 열기');
    toggle.setAttribute('aria-controls', 'pwaDrawer');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span class="pwa-bars" aria-hidden="true"><span></span><span></span><span></span></span>';
    headerNav.appendChild(toggle);

    var backdrop = document.createElement('div');
    backdrop.className = 'pwa-drawer-backdrop';
    backdrop.id = 'pwaDrawerBackdrop';
    backdrop.hidden = true;

    var drawer = document.createElement('aside');
    drawer.className = 'pwa-drawer';
    drawer.id = 'pwaDrawer';
    drawer.setAttribute('aria-label', '모바일 메뉴');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML =
      '<div class="pwa-drawer-head">' +
        '<a class="pwa-drawer-brand" href="/" aria-label="투미재개발부동산중개법인 홈"><img src="/tumi-logo.png" alt="" width="36" height="36" /><span>투미</span></a>' +
        '<button class="pwa-drawer-close" type="button" aria-label="메뉴 닫기">✕</button>' +
      '</div>' +
      '<nav class="pwa-drawer-nav" aria-label="모바일 주요 메뉴">' +
        '<a href="/#report">구역 분석 <small>구역별 분석 전체</small></a>' +
        '<a href="/#column">투미 칼럼 <small>칼럼·영상 요약</small></a>' +
        '<a href="/#qa">재개발 실무 Q&amp;A <small>실무 정리 전체</small></a>' +
        '<a href="/home/news/">구역 소식 <small>오늘의 고시·공람</small></a>' +
        '<a href="https://tumi-consulting.github.io/?utm_source=tumi_home">구역 진단기 <small>무료 진단</small></a>' +
        '<a href="https://tumi7777.com/sell/">매도 접수 <small>간편 접수</small></a>' +
        '<a href="https://cafe.naver.com/real9990">네이버 카페 <small>매물보기</small></a>' +
      '</nav>' +
      '<div class="pwa-drawer-foot">' +
        '<span class="pwa-drawer-label">바로 상담</span>' +
        '<a class="pwa-kakao" href="https://pf.kakao.com/_XWxjbs/chat">카카오톡 상담</a>' +
        '<a href="tel:02-2294-7777">전화 02-2294-7777</a>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function open() {
      backdrop.hidden = false;
      document.body.classList.add('pwa-drawer-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', '메뉴 닫기');
      drawer.setAttribute('aria-hidden', 'false');
    }
    function close() {
      if (!document.body.classList.contains('pwa-drawer-open')) return;
      document.body.classList.remove('pwa-drawer-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', '메뉴 열기');
      drawer.setAttribute('aria-hidden', 'true');
      window.setTimeout(function () {
        if (!document.body.classList.contains('pwa-drawer-open')) backdrop.hidden = true;
      }, 260);
    }
    toggle.addEventListener('click', function () {
      if (document.body.classList.contains('pwa-drawer-open')) close();
      else open();
    });
    backdrop.addEventListener('click', close);
    var closeBtn = drawer.querySelector('.pwa-drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', close);
    var links = drawer.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) links[i].addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });

    return drawer;
  }

  /* 상단 헤더에 컴팩트 알약 버튼 1개 삽입 (≡ 바로 왼쪽) */
  function addHeaderButton() {
    if (installed) return;
    if (document.querySelector('.pwa-header-btn')) return;
    var nav = document.querySelector('.site-header .nav');
    if (!nav) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pwa-install-btn pwa-header-btn';
    btn.setAttribute('data-pwa-install', '');
    btn.textContent = '📲 홈에 추가';
    var toggle = nav.querySelector('#menuToggle, .menu-toggle, .pwa-menu-toggle');
    if (toggle && toggle.parentNode === nav) nav.insertBefore(btn, toggle);
    else nav.appendChild(btn);
  }

  /* 드로어 안에 설치 버튼 1개 삽입 */
  function addDrawerButton() {
    if (installed) return;
    if (document.querySelector('.drawer .pwa-install-btn, .m-drawer .pwa-install-btn, .pwa-drawer .pwa-install-btn')) return;

    var drawer = document.querySelector('.drawer, .m-drawer');
    if (!drawer) drawer = buildAutoDrawer();
    if (!drawer) return;

    var nav = drawer.querySelector('.drawer-nav, .m-drawer-nav, .pwa-drawer-nav') || drawer;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pwa-install-btn';
    btn.setAttribute('data-pwa-install', '');
    btn.textContent = LABEL;
    nav.appendChild(btn);
  }

  /* ---------------------------------------------------------------
     안내 모달
     --------------------------------------------------------------- */
  function ensureModal() {
    if (modalEl) return modalEl;
    var wrap = document.createElement('div');
    wrap.className = 'pwa-modal-backdrop';
    wrap.id = 'pwaModal';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="pwa-modal" role="dialog" aria-modal="true" aria-labelledby="pwaModalTitle" tabindex="-1">' +
        '<button class="pwa-modal-x" type="button" aria-label="닫기">✕</button>' +
        '<div class="pwa-modal-content"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) closeModal();
    });
    var x = wrap.querySelector('.pwa-modal-x');
    if (x) x.addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !wrap.hidden) closeModal();
    });
    modalEl = wrap;
    return wrap;
  }

  function openModal(html) {
    var m = ensureModal();
    var content = m.querySelector('.pwa-modal-content');
    content.innerHTML = html;
    var closeBtn = m.querySelector('.pwa-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    m.hidden = false;
    document.body.classList.add('pwa-modal-open');
    window.requestAnimationFrame(function () {
      m.classList.add('pwa-modal-in');
    });
    var focusEl = closeBtn || m.querySelector('.pwa-modal-cta') || m.querySelector('.pwa-modal');
    if (focusEl) {
      try { focusEl.focus({ preventScroll: true }); } catch (e) { try { focusEl.focus(); } catch (e2) {} }
    }
  }

  function closeModal() {
    if (!modalEl || modalEl.hidden) return;
    modalEl.classList.remove('pwa-modal-in');
    modalEl.hidden = true;
    document.body.classList.remove('pwa-modal-open');
  }

  var SHARE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"></path><path d="M8 8l4-4 4 4"></path><path d="M6 12H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1"></path></svg>';

  function iosModalHtml() {
    return '' +
      '<div class="pwa-modal-kicker">아이폰 · 사파리</div>' +
      '<h3 class="pwa-modal-title" id="pwaModalTitle">홈 화면에 투미홈피 추가</h3>' +
      '<p class="pwa-modal-lead">아래 두 단계만 따라 하시면 돼요.</p>' +
      '<ol class="pwa-steps">' +
        '<li><span class="pwa-step-num">1</span><span class="pwa-step-text">화면 <b>아래 가운데 공유 버튼</b>을 누릅니다.</span>' +
          '<span class="pwa-share-ico" aria-label="공유 버튼">' + SHARE_SVG + '</span></li>' +
        '<li class="pwa-step-sep" aria-hidden="true">↓</li>' +
        '<li><span class="pwa-step-num">2</span><span class="pwa-step-text">목록에서 <b>‘홈 화면에 추가’</b>를 누르고, 오른쪽 위 <b>‘추가’</b>를 누릅니다.</span></li>' +
      '</ol>' +
      '<button class="pwa-modal-close" type="button">닫기</button>';
  }

  function kakaoModalHtml() {
    var intentUrl = 'intent://' + window.location.host + window.location.pathname + window.location.search +
      '#Intent;scheme=https;package=com.android.chrome;end';
    var steps = IS_ANDROID
      ? '<ol class="pwa-steps">' +
          '<li><span class="pwa-step-num">1</span><span class="pwa-step-text">오른쪽 위 <b>⋮</b>를 누릅니다.</span></li>' +
          '<li><span class="pwa-step-num">2</span><span class="pwa-step-text"><b>‘다른 브라우저로 열기’</b>에서 <b>크롬</b>을 선택합니다.</span></li>' +
        '</ol>'
      : '<ol class="pwa-steps">' +
          '<li><span class="pwa-step-num">1</span><span class="pwa-step-text">오른쪽 위 <b>⋯</b>를 누릅니다.</span></li>' +
          '<li><span class="pwa-step-num">2</span><span class="pwa-step-text"><b>‘Safari로 열기’</b>를 누릅니다.</span></li>' +
        '</ol>';
    return '' +
      '<div class="pwa-modal-kicker">카카오톡 안에서 열려 있어요</div>' +
      '<h3 class="pwa-modal-title" id="pwaModalTitle">외부 브라우저로 열어 주세요</h3>' +
      '<p class="pwa-modal-lead">카카오톡 안에서는 홈 화면에 추가가 되지 않아요. 크롬이나 사파리에서 열면 바로 추가할 수 있어요.</p>' +
      steps +
      (IS_ANDROID ? '<a class="pwa-modal-cta" href="' + intentUrl + '">크롬으로 열기</a>' : '') +
      '<button class="pwa-modal-close" type="button">닫기</button>' +
      (IS_ANDROID
        ? '<p class="pwa-modal-note">크롬이 없다면 ‘다른 브라우저로 열기’에서 기본 브라우저를 선택하세요.</p>'
        : '<p class="pwa-modal-note">Safari로 열린 뒤 공유 버튼 → ‘홈 화면에 추가’를 누르세요.</p>');
  }

  function genericModalHtml() {
    return '' +
      '<div class="pwa-modal-kicker">브라우저 메뉴에서 추가</div>' +
      '<h3 class="pwa-modal-title" id="pwaModalTitle">홈 화면에 투미홈피 추가</h3>' +
      '<p class="pwa-modal-lead">지금 쓰는 브라우저 메뉴에서 바로 추가할 수 있어요.</p>' +
      '<ol class="pwa-steps">' +
        '<li><span class="pwa-step-num">1</span><span class="pwa-step-text">브라우저 오른쪽 위 <b>⋮ (또는 메뉴)</b>를 누릅니다.</span></li>' +
        '<li><span class="pwa-step-num">2</span><span class="pwa-step-text"><b>‘앱 설치’</b> 또는 <b>‘홈 화면에 추가’</b>를 누릅니다.</span></li>' +
      '</ol>' +
      '<button class="pwa-modal-close" type="button">닫기</button>';
  }

  /* ---------------------------------------------------------------
     버튼 클릭 동작
     --------------------------------------------------------------- */
  function handleInstallClick() {
    if (installed || isStandalone()) {
      hideAll();
      return;
    }
    if (IS_KAKAO) {
      openModal(kakaoModalHtml());
      return;
    }
    if (IS_IOS) {
      openModal(iosModalHtml());
      return;
    }
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        promptEvent.prompt();
        if (promptEvent.userChoice && typeof promptEvent.userChoice.then === 'function') {
          promptEvent.userChoice.then(function (choice) {
            if (choice && choice.outcome === 'accepted') hideAll();
          }).catch(function () {});
        }
      } catch (e) {
        openModal(genericModalHtml());
      }
      return;
    }
    openModal(genericModalHtml());
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var host = window.location.hostname;
    if (window.location.protocol !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') return;
    try {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    } catch (e) {}
  }

  function init() {
    injectStyle();
    registerSW();

    if (isStandalone()) {
      document.documentElement.classList.add('pwa-is-standalone');
      installed = true;
      return;
    }

    addDrawerButton();
    addHeaderButton();

    // 위임: 상단 헤더 알약 버튼과 드로어 버튼 모두 같은 동작
    document.addEventListener('click', function (e) {
      var target = e.target;
      var btn = target && target.closest ? target.closest('.pwa-install-btn') : null;
      if (!btn) return;
      e.preventDefault();
      handleInstallClick();
    });
  }

  /* beforeinstallprompt는 DOMContentLoaded 전에 올 수 있어 스크립트 실행 즉시 등록 */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });
  window.addEventListener('appinstalled', function () {
    hideAll();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
