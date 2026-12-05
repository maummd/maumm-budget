// 마음 가계부 핵심 계산 (화면 · 서버와 무관 — node로 시험할 수 있어요)
//  - 분류 트리(엑셀 '현금흐름' 지출 세목 그대로) · 결제수단
//  - 카드 · 은행 · 페이 알림/문자 읽기 (parseMsg)
//  - 가맹점 → 분류 자동 분류 (학습 규칙 → 낱말 사전 → AI는 화면에서)
//  - 기존 엑셀 가계부 불러오기 (importBook)

export const FIXED = '고정비', VAR = '변동비';
// [대분류, 고정/변동, [소분류…]]
export const DEFAULT_CATS = [
  ['주거', FIXED, ['관리비', '전세대출', '월세']],
  ['통신', FIXED, ['휴대폰', '인터넷/TV', '구독']],
  ['보험', FIXED, ['보장성']],
  ['이자', FIXED, ['주담대', '신용']],
  ['교통', FIXED, ['대중교통/택시']],
  ['기타', FIXED, ['세금/공과금']],
  ['차량', VAR, ['자동차보험', '주유', '기타유지비']],
  ['식비', VAR, ['집밥', '외식/배달', '카페/간식']],
  ['취미', VAR, ['음악', '문화', '여행']],
  ['개발', VAR, ['운동', '교육']],
  ['자녀', VAR, ['자녀 교육비', '돌봄비', '용돈']],
  ['꾸밈', VAR, ['미용', '의류/잡화']],
  ['관계', VAR, ['경조사', '모임']],
  ['건강', VAR, ['의료']],
  ['반려동물', VAR, ['동물병원', '용품']],
  ['생활', VAR, ['생필품', '기타']],
];
export const INCOME_KINDS = ['회사', '기타', '금융투자'];
export const SAVE_KINDS = ['적금', '예금', '외화', '기타투자'];
export const DEFAULT_METHODS = ['신한 체크', '하나 체크', '카뱅/네이버페이', '현대 신용', '현금', '지역사랑상품권'];
// 카드 대금 · 계좌 이체처럼 '이미 하나하나 적은 지출을 한꺼번에 갚는' 항목 — 합계에서 빼요 (두 번 세지 않게)
export const TRANSFER = '카드대금/이체';

export const subOf = (cats) => { const m = {}; (cats || DEFAULT_CATS).forEach(([g, f, subs]) => subs.forEach((s) => { m[s] = { g, f }; })); return m; };
export const allSubs = (cats) => (cats || DEFAULT_CATS).flatMap(([, , s]) => s);

// ---------- 금액 · 날짜 ----------
export const won = (n) => (Math.round(+n || 0)).toLocaleString('ko-KR');
export const num = (s) => { if (typeof s === 'number') return s; const t = String(s ?? '').replace(/[,\s원₩*]/g, ''); if (/^=/.test(t)) { try { return t.slice(1).split('+').reduce((a, b) => a + (+b || 0), 0); } catch (e) { return 0; } } const v = parseFloat(t); return isFinite(v) ? v : 0; };
export const ymd = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export const ym = (s) => String(s || '').slice(0, 7);

// ---------- 가맹점 이름 다듬기 (학습 규칙의 열쇠) ----------
export function mkey(s) {
  return String(s || '').toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/(주식회사|㈜|\(주\)|주\)|코리아|korea|유한회사)/g, ' ')
    .replace(/\d+호점|\d+점$|[가-힣]{1,6}점$|지점$|본점$/g, '')
    .replace(/[^0-9a-z가-힣]/g, '')
    .slice(0, 16);
}

// ---------- 낱말 사전 (가맹점 · 메모 → 소분류) ----------
export const KEYWORDS = [
  ['카페/간식', /스타벅스|커피|카페|cafe|coffee|이디야|투썸|메가커피|메가mgc|컴포즈|빽다방|폴바셋|할리스|공차|베이커리|빵|파리바게|뚜레쥬르|던킨|배스킨|베스킨|설빙|디저트|떡|아이스크림|간식|편의점|gs25|cu |씨유|세븐일레븐|이마트24|미니스톱|요플레|과자/i],
  ['외식/배달', /배달의민족|배민|쿠팡이츠|요기요|땡겨요|식당|음식|치킨|피자|버거|맥도날드|롯데리아|맘스터치|서브웨이|김밥|분식|국밥|마라|짜장|중식|한식|일식|초밥|스시|라멘|돈까스|돈가스|고기|삼겹|갈비|냉면|칼국수|국수|순대|족발|보쌈|뷔페|레스토랑|밥$|점심|저녁|외식|아웃백|빕스|도시락|한솥/i],
  ['집밥', /마트|이마트|홈플러스|롯데마트|하나로|농협|코스트코|트레이더스|노브랜드|식자재|정육|반찬|야채|채소|과일|쌀|우유|컬리|마켓컬리|오아시스|ssg|쓱|장보기|집밥/i],
  ['생필품', /다이소|생필품|올리브영|무인양품|세제|휴지|화장지|생활용품|쿠팡|coupang|11번가|g마켓|지마켓|옥션|위메프|티몬|네이버쇼핑|스마트스토어|알리|테무/i],
  ['주유', /주유|오일|gs칼텍스|sk에너지|s-oil|에쓰오일|현대오일|알뜰주유|충전소|lpg|전기차충전/i],
  ['기타유지비', /세차|정비|타이어|카센터|자동차검사|주차|하이패스|톨게이트|도로공사/i],
  ['자동차보험', /자동차보험|다이렉트.*자동차/i],
  ['대중교통/택시', /택시|카카오t|카카오모빌|우티|티머니|지하철|버스|코레일|ktx|srt|교통카드|알뜰교통|기후동행/i],
  ['의료', /병원|의원|약국|치과|한의원|내과|소아과|정형외과|피부과|안과|이비인후과|산부인과|검진|약$|의료/i],
  ['동물병원', /동물병원|애견병원|펫.*병원/i],
  ['용품', /펫|애견|사료|고양이|강아지|댕댕/i],
  ['자녀 교육비', /학원|태권도|피아노|미술|씽크빅|구몬|눈높이|학습지|방과후|어린이집|유치원|교재|문제집/i],
  ['돌봄비', /돌봄|등하원|베이비시터|시터/i],
  ['교육', /교육|강의|수강|인강|클래스101|도서|서점|교보|yes24|예스24|알라딘|책|학자금|등록금/i],
  ['운동', /헬스|피트니스|필라테스|요가|수영|골프|탁구|테니스|클라이밍|운동|체육/i],
  ['문화', /cgv|메가박스|롯데시네마|영화|공연|전시|박물관|미술관|키즈카페|키카|아쿠아리움|놀이공원|에버랜드|롯데월드|티켓|넷플릭스|멜론|문화/i],
  ['여행', /호텔|숙박|에어비앤비|야놀자|여기어때|항공|대한항공|아시아나|제주항공|진에어|티웨이|여행|투어|리조트|펜션|면세/i],
  ['음악', /음악|악기|레슨/i],
  ['미용', /미용실|헤어|네일|피부관리|화장품|이니스프리|아리따움|미용|헤어오일/i],
  ['의류/잡화', /유니클로|자라|zara|h&m|무신사|지그재그|에이블리|탑텐|스파오|의류|옷|신발|가방|나이키|아디다스|잡화|모닝글로리|문구/i],
  ['경조사', /축의|조의|부의|경조|선물|꽃|화환|돌잔치/i],
  ['모임', /모임|회식|동창|계모임/i],
  ['휴대폰', /skt|sk텔레콤|kt |케이티|lg유플러스|lgu|유플러스|알뜰폰|휴대폰|통신요금/i],
  ['인터넷/TV', /인터넷|iptv|btv|올레tv|u\+tv|케이블/i],
  ['구독', /icloud|아이클라우드|google|구글|youtube|유튜브|넷플릭스|netflix|디즈니|티빙|웨이브|쿠팡와우|네이버플러스|구독|apple\.com|애플/i],
  ['관리비', /관리비/i],
  ['세금/공과금', /가스|전기|수도|한전|도시가스|세금|주민세|재산세|자동차세|지방세|국세|공과금|과태료/i],
  ['보장성', /보험|손보|생명|화재|라이나|메리츠|db손해|현대해상|삼성화재|흥국|농협생명/i],
  [TRANSFER, /카드대금|카드 대금|신카\(|신카$|결제대금|자동이체.*카드|선결제/i],
];

// 분류: 학습 규칙(가맹점 열쇠) → 사전. 없으면 ''(AI · 사람에게 넘김)
export function classify(merchant, memo, rules, cats) {
  const valid = new Set([...allSubs(cats), TRANSFER]);
  const k = mkey(merchant);
  if (k && rules && rules[k] && valid.has(rules[k])) return { cat: rules[k], by: 'rule' };
  // 가맹점 열쇠가 학습 열쇠를 포함 (예: 스타벅스강남 → 스타벅스)
  if (k && rules) { const hit = Object.keys(rules).filter((r) => r.length >= 3 && k.includes(r)).sort((a, b) => b.length - a.length)[0]; if (hit && valid.has(rules[hit])) return { cat: rules[hit], by: 'rule' }; }
  const text = `${merchant || ''} ${memo || ''}`;
  for (const [c, re] of KEYWORDS) if (re.test(text) && valid.has(c)) return { cat: c, by: 'dict' };
  return { cat: '', by: '' };
}

// ---------- 카드 · 은행 · 페이 알림/문자 읽기 ----------
const ISSUERS = [
  ['현대', /현대카드|현대\s?[0-9*]{3,4}|hyundai/i], ['신한', /신한카드|신한체크|신한은행|신한\s?[0-9*]{3,4}|신한\(|^신한\s/], ['삼성', /삼성카드|삼성\s?[0-9*]{3,4}|삼성\(/],
  ['국민', /kb국민|국민카드|kb카드|kb\s?[0-9*]{3,4}/i], ['하나', /하나카드|하나체크|하나\(|하나\s?[0-9*]{3,4}/], ['롯데', /롯데카드|롯데\s?[0-9*]{3,4}/],
  ['우리', /우리카드|우리체크|우리\(|우리\s?[0-9*]{3,4}/], ['NH', /nh농협|농협카드|nh카드|nh\s?[0-9*]{3,4}/i], ['BC', /bc카드|비씨카드|bc\s?[0-9*]{3,4}/i],
  ['씨티', /씨티카드|citi/i], ['카카오뱅크', /카카오뱅크|카뱅/], ['토스', /토스뱅크|토스페이|toss/i], ['카카오페이', /카카오페이|kakaopay/i],
  ['네이버페이', /네이버페이|naver ?pay|npay/i], ['삼성페이', /삼성페이/], ['페이코', /payco|페이코/i], ['지역화폐', /지역화폐|지역사랑|온누리|서울페이|경기지역화폐|제로페이/],
  ['IBK', /ibk|기업은행/i], ['케이뱅크', /케이뱅크|k bank/i], ['SC', /sc제일|제일은행/i],
];
export function issuerOf(t) { for (const [n, re] of ISSUERS) if (re.test(t)) return n; return ''; }
const NOISE = /^(\[?web발신\]?|\[?국외발신\]?|승인|일시불|할부|누적|잔액|체크|신용|카드|결제|출금|입금|사용|승인취소|취소|님|고객님|본인|개인|법인|체크카드|신용카드|가족카드|\d+개월|\d+\s*개월|광고|국내|해외)$/i;

export function parseMsg(raw, now) {
  const text = String(raw || '').replace(/\r/g, '').trim();
  if (!text) return null;
  now = now || new Date();
  const flat = text.replace(/\s+/g, ' ');
  // 광고 · 인증번호 · 대출 안내는 건너뜀
  if (/인증번호|본인확인|\(광고\)|광고\)|대출 ?상품|이벤트|쿠폰이 도착|청구서|명세서|결제예정|결제 예정|납부하실/.test(flat) && !/승인|결제 ?완료|출금/.test(flat)) return null;
  const isCancel = /취소/.test(flat) && /승인|결제/.test(flat);
  const isIn = /입금/.test(flat) && !/출금|승인|결제/.test(flat);
  const isOut = /승인|결제|출금|사용|이체/.test(flat) || isCancel;
  if (!isIn && !isOut) return null;
  // 금액: 잔액 · 누적 금액은 빼고 첫 번째
  let amt = 0; const reAmt = /([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)\s*원/g; let m;
  while ((m = reAmt.exec(flat))) {
    const before = flat.slice(Math.max(0, m.index - 6), m.index);
    if (/누적|잔액|한도|잔여|포인트|적립/.test(before)) continue;
    amt = num(m[1]); break;
  }
  let cur = 'KRW';
  if (!amt) { const fx = flat.match(/(USD|JPY|EUR|CNY|\$)\s*([0-9.,]+)/i); if (fx) { amt = num(fx[2]); cur = fx[1] === '$' ? 'USD' : fx[1].toUpperCase(); } }
  if (!amt) return null;
  // 날짜 · 시간
  let d = new Date(now); const dm = flat.match(/(\d{1,2})[\/.월-]\s?(\d{1,2})일?\s*(\d{1,2}):(\d{2})/) || flat.match(/(\d{1,2})\/(\d{1,2})/);
  if (dm) { const mo = +dm[1] - 1, da = +dm[2]; let y = now.getFullYear(); if (mo > now.getMonth() + 1) y -= 1; d = new Date(y, mo, da, dm[3] ? +dm[3] : 12, dm[4] ? +dm[4] : 0); }
  const time = dm && dm[3] ? `${String(dm[3]).padStart(2, '0')}:${dm[4]}` : '';
  // 가맹점: 줄 단위로 보고 금액 · 날짜 · 이름(*표시) · 잡음 줄을 지운 뒤 남는 첫 글
  const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  let merchant = '';
  const clean = (s) => s.replace(/\[.*?\]/g, ' ').replace(/([0-9,]+)\s*원/g, ' ').replace(/\d{1,2}[\/.-]\d{1,2}\s*\d{1,2}:\d{2}/g, ' ').replace(/\d{1,2}:\d{2}/g, ' ')
    .replace(/[가-힣]\*[가-힣]?님?|[가-힣]{1,2}\*{1,2}[가-힣]?님?/g, ' ').replace(/(누적|잔액|한도)\s*[-0-9,]*원?/g, ' ').replace(/\(\d{3,4}\)|\d{4}\*+\d*|\*{2,}\d+/g, ' ')
    .replace(/(현대|신한|삼성|kb국민|국민|하나|롯데|우리|nh농협|농협|bc|비씨|씨티)\s?(카드|체크)?/gi, ' ').replace(/(카카오페이|네이버페이|토스페이|삼성페이|페이코|payco|kakaopay)/gi, ' ').replace(/\d{2,6}-[\d*]{2,6}-[\d*]{2,8}/g, ' ').replace(/(신한|국민|하나|우리|농협|기업)은행/g, ' ').replace(/(승인취소|승인|일시불|할부\s?\d*개월?|\d+개월|체크|신용|결제완료|결제 완료|결제|출금|사용|취소|님|web발신|입금|이체)/gi, ' ').replace(/\s+/g, ' ').trim();
  const cand = lines.map(clean).filter((s) => s && s.length >= 2 && !NOISE.test(s) && !/^[0-9\s\-:/.,]+$/.test(s));
  // 날짜 줄 바로 다음 줄이 가맹점인 경우가 많아요 (현대 · KB · 삼성)
  const di = lines.findIndex((l) => /\d{1,2}[\/.]\d{1,2}\s*\d{1,2}:\d{2}/.test(l));
  if (di >= 0) { const tail = clean(lines[di].replace(/^.*\d{1,2}:\d{2}/, '')); if (tail.length >= 2) merchant = tail; else if (lines[di + 1]) { const nx = clean(lines[di + 1]); if (nx.length >= 2 && !/누적|잔액/.test(lines[di + 1])) merchant = nx; } }
  if (!merchant) merchant = cand.sort((a, b) => b.length - a.length).find((s) => !/카드|은행|뱅크/.test(s)) || cand[0] || '';
  merchant = merchant.replace(/^(에서|으로|로)\s*/, '').slice(0, 30);
  const issuer = issuerOf(flat);
  const kind = /체크/.test(flat) ? '체크' : /신용|일시불|할부|개월/.test(flat) ? '신용' : /페이/.test(issuer) ? '페이' : /출금|입금|이체/.test(flat) ? '계좌' : '';
  const inst = (flat.match(/(\d+)\s*개월/) || [])[1];
  return { amt: isCancel ? -amt : amt, cur, d: ymd(d), time, merchant, issuer, kind, inst: inst ? +inst : 0, k: isIn ? 'in' : 'out', cancel: isCancel, raw: text.slice(0, 400) };
}

// 결제수단 이름 고르기: 사용자가 쓰는 이름 중 카드사 · 종류가 맞는 것 → 없으면 '현대 신용' 같은 새 이름
export function methodFor(p, methods) {
  const ms = methods || DEFAULT_METHODS;
  if (!p || !p.issuer) return '';
  const hit = ms.find((m) => m.includes(p.issuer) && (!p.kind || m.includes(p.kind))) || (!p.kind || p.kind === '계좌' ? ms.find((m) => m.includes(p.issuer)) : null);
  if (hit) return hit;
  if (/카카오페이|네이버페이|토스|페이코|삼성페이/.test(p.issuer)) return ms.find((m) => /페이/.test(m)) || p.issuer;
  return p.issuer + (p.kind ? ' ' + p.kind : '');
}

// 같은 결제가 알림과 문자로 두 번 들어오면 하나만 (금액 같고 가맹점 비슷 · 3분 안)
export function isDup(a, list) {
  return (list || []).some((b) => b.amt === a.amt && b.d === a.d && (!a.time || !b.time || Math.abs(tmin(a.time) - tmin(b.time)) <= 3)
    && (!a.merchant || !b.merchant || mkey(a.merchant).slice(0, 4) === mkey(b.merchant).slice(0, 4) || a.time === b.time));
}
const tmin = (t) => { const [h, m] = String(t || '0:0').split(':'); return +h * 60 + +m; };

// ---------- 월 요약 ----------
export function monthSummary(txs, month, cats) {
  const S = subOf(cats), out = { inc: 0, save: 0, out: 0, fixed: 0, vari: 0, transfer: 0, bySub: {}, byGroup: {}, byWho: {}, byMethod: {}, byIncome: {}, bySave: {}, n: 0, unconf: 0 };
  (txs || []).filter((t) => ym(t.d) === month).forEach((t) => {
    out.n++; if (t.conf === false) out.unconf++;
    const a = +t.amt || 0;
    if (t.k === 'in') { out.inc += a; out.byIncome[t.cat || '기타'] = (out.byIncome[t.cat || '기타'] || 0) + a; return; }
    if (t.k === 'save') { out.save += a; out.bySave[t.cat || '기타투자'] = (out.bySave[t.cat || '기타투자'] || 0) + a; return; }
    if (t.cat === TRANSFER) { out.transfer += a; return; }
    out.out += a;
    const s = t.cat || '미분류', g = (S[s] || {}).g || '미분류';
    if ((S[s] || {}).f === FIXED) out.fixed += a; else out.vari += a;
    out.bySub[s] = (out.bySub[s] || 0) + a; out.byGroup[g] = (out.byGroup[g] || 0) + a;
    const w = t.whoName || '가족'; out.byWho[w] = (out.byWho[w] || 0) + a;
    const m = t.method || '미지정'; out.byMethod[m] = (out.byMethod[m] || 0) + a;
  });
  return out;
}

// ---------- 기존 엑셀 가계부 불러오기 ----------
// tables: MReader.read(xlsx).tables = [{name, rows:[[...]]}] (칸 위치는 엑셀 그대로)
// 1) '1월'~'12월' 시트: 수입(L~O) · 저축/투자(L~O) · 지출내역(Q~W: 거래일 · 지출방법 · 대분류 · 중분류 · 소분류 · 금액 · 세부항목)
// 2) '현금흐름' 시트: 예산 (대분류 · 소분류 × 월별 예산/지출)
// 3) '자산' 시트: 유동자산 · 부동자산
// 4) 그 밖의 표: 날짜 · 금액 · 내용 칸을 찾아 지출로
export function importBook(tables, year, cats) {
  year = year || new Date().getFullYear();
  const S = subOf(cats), txs = [], budgets = {}, assets = [], newSubs = new Set(), notes = {};
  const isDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(String(v || ''));
  const toD = (v, mo) => { const s = String(v || ''); if (isDate(s)) return s.slice(0, 10); const m = s.match(/(\d{1,2})[\/.월]\s?(\d{1,2})/); return m ? `${year}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}` : ''; };
  const fixSub = (s) => {
    s = String(s || '').trim(); if (!s) return '';
    if (S[s]) return s;
    if (/신용|신카|카드/.test(s) && !/이자/.test(s)) return s === '신용' ? TRANSFER : TRANSFER;
    if (/교육비|학원|태권/.test(s)) return '자녀 교육비';
    if (/돌봄/.test(s)) return '돌봄비';
    if (/휴대폰/.test(s)) return '휴대폰';
    if (/교육/.test(s)) return '교육';
    newSubs.add(s); return s;
  };
  for (const t of tables || []) {
    const mm = String(t.name).trim().match(/^(\d{1,2})월$/);
    if (mm) {
      const mo = +mm[1], first = `${year}-${String(mo).padStart(2, '0')}-01`;
      const rows = t.rows;
      // 메모(목표/결산) 칸
      const memo = rows.map((r) => r[0]).find((v) => v && String(v).length > 15 && !/^=|현금흐름/.test(v));
      if (memo) notes[`${year}-${String(mo).padStart(2, '0')}`] = String(memo).slice(0, 1500);
      // 지출내역 머리줄: Q=거래일(16) … W=세부항목(22)
      const hi = rows.findIndex((r) => String(r[16] || '').trim() === '거래일' && /세부/.test(String(r[22] || '')));
      if (hi >= 0) {
        let last = first;
        for (const r of rows.slice(hi + 1)) {
          const amt = num(r[21]); const memoS = String(r[22] || '').trim(); const sub = String(r[20] || r[19] || '').trim();
          if (!amt || (!memoS && !sub)) continue;
          if (/^합계|^계$/.test(memoS)) continue;
          const d = toD(r[16]) || last; last = d;
          const cat = fixSub(sub);
          txs.push({ d: ym(d) === `${year}-${String(mo).padStart(2, '0')}` ? d : (isDate(r[16]) ? d : first), k: 'out', amt, cat, method: String(r[17] || '').trim(), memo: memoS, merchant: memoS, src: 'import', conf: !!cat });
        }
      }
      // 수입 / 저축 · 투자 (L=11 거래일, M=12 내용/분류, N=13 금액, O=14 비고)
      let mode = '';
      for (const r of rows) {
        const L = String(r[11] || '').trim(), M = String(r[12] || '').trim(), N = r[13], O = String(r[14] || '').trim();
        if (L === '저축/투자' || (/^저축/.test(L) && !M)) { mode = 'save'; continue; }
        if (L === '거래일' && M === '내용') { mode = 'in'; continue; }
        if (L === '거래일' && M === '분류') { mode = mode || 'save'; continue; }
        if (!mode) continue;
        if (/^합계/.test(M)) { if (mode === 'in') mode = ''; continue; }
        const amt = num(N); if (!amt) continue;
        const d = toD(L) || first;
        if (mode === 'in') txs.push({ d, k: 'in', amt, cat: INCOME_KINDS.includes(M) ? M : '기타', memo: O, src: 'import', conf: true });
        else txs.push({ d, k: 'save', amt, cat: SAVE_KINDS.includes(M) ? M : '기타투자', memo: O, src: 'import', conf: true });
      }
      continue;
    }
    if (/현금흐름/.test(t.name)) {
      // '지출 세목' 아래: A=대분류, B=소분류, C,E,G… = 월별 예산
      const hi = t.rows.findIndex((r) => /지출 세목/.test(String(r[0] || '')));
      if (hi >= 0) for (const r of t.rows.slice(hi + 1)) {
        const g = String(r[0] || '').trim(), s = String(r[1] || '').trim();
        if (!g || !s || /계$/.test(g)) { if (/^계$/.test(g)) break; continue; }
        for (let mo = 1; mo <= 12; mo++) { const b = num(r[2 + (mo - 1) * 2]); if (b > 0) { const k = `${year}-${String(mo).padStart(2, '0')}`; (budgets[k] = budgets[k] || {})[fixSub(s)] = b; } }
      }
      continue;
    }
    if (/^자산/.test(t.name)) {
      let sec = '유동';
      for (const r of t.rows) {
        const a = String(r[0] || '').trim(), b = String(r[1] || '').trim();
        if (/^부동자산/.test(a)) { sec = '부동'; continue; }
        if (/^유동자산|자산\s*$|^총|합계|기준|수익률/.test(a) || /^총/.test(b)) continue;
        if (sec === '유동' && a) { const v = num(r[3]); if (v) assets.push({ name: a.replace(/\(\$\)|;.*$/g, (x) => x.startsWith(';') ? ' ' + x.slice(1) : x), kind: /외화/.test(a) ? '외화' : /irp/i.test(a) ? '연금' : /적금/.test(a) ? '적금' : /예금/.test(a) ? '예금' : /금현물|금$/.test(a) ? '금' : /주식/.test(a) ? '주식' : '기타', amt: v, fx: num(r[2]) || 0 }); }
        if (sec === '부동' && b && b !== '/') { const v = num(r[3]); if (v) assets.push({ name: b, kind: '부동산', sub: String(r[2] || ''), amt: v, due: String(r[4] || ''), note: String(r[5] || '') }); }
        if (/^미국|^초기/.test(a)) break;
      }
      continue;
    }
  }
  // 학습: 세부항목(가맹점) → 소분류
  const rules = {};
  const cnt = {};
  txs.filter((t) => t.k === 'out' && t.cat && t.merchant).forEach((t) => { const k = mkey(t.merchant); if (k.length < 2) return; cnt[k] = cnt[k] || {}; cnt[k][t.cat] = (cnt[k][t.cat] || 0) + 1; });
  Object.entries(cnt).forEach(([k, m]) => { rules[k] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; });
  // 분류가 빈 지출은 학습 규칙 · 사전으로 채우고 '확인 필요'로 표시
  txs.filter((t) => t.k === 'out' && !t.cat).forEach((t) => { const c = classify(t.merchant, t.memo, rules, cats); t.cat = c.cat; t.ai = c.by || ''; t.conf = false; });
  return { txs, budgets, assets, rules, newSubs: [...newSubs], notes };
}

// ---------- 내보내기용: 월별 엑셀 표 (원래 가계부와 같은 칸 순서) ----------
export function monthTable(txs, month) {
  const L = (txs || []).filter((t) => ym(t.d) === month).sort((a, b) => (a.d < b.d ? -1 : 1));
  return {
    inc: L.filter((t) => t.k === 'in').map((t) => [t.d, t.cat, t.amt, t.memo || '', t.whoName || '']),
    save: L.filter((t) => t.k === 'save').map((t) => [t.d, t.cat, t.amt, t.memo || '', t.whoName || '']),
    out: L.filter((t) => t.k === 'out').map((t) => [t.d, t.method || '', t.cat || '', t.amt, t.memo || t.merchant || '', t.whoName || '', t.src || '']),
  };
}
