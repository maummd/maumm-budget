// 마음 가계부 저장소: Firebase(가족이 함께 씀) 또는 이 기기 전용 시험 모드.
// 화면(index.template.html)은 window.MB_STORE · window.MB_CORE 만 씁니다.
//
// Firestore 구조
//   users/{uid}                       { hid, name }                 내가 속한 가정
//   joinCodes/{code}                  { hid }                       가족 초대 코드 → 가정
//   homes/{hid}                       { name, owner, joinCode, cats, methods, budgets, rules, notes, plans, updated }
//   homes/{hid}/members/{uid}         { name, role: parent|child, color, email }
//   homes/{hid}/tx/{id}               { d, time, k: out|in|save, amt, cat, method, memo, merchant, who, whoName, src, conf, raw }
//   homes/{hid}/assets/{YYYY-MM}      { items:[{name, owner, kind, amt, fx, note}] }
//   homes/{hid}/inbox/{id}            { key, t, at, dev }  아이폰 단축어가 로그인 없이 넣는 결제 문자 (가정 열쇠 필요)
//   homes/{hid}/secret/ingest         { key }               단축어 열쇠 (부모만 읽기)
import * as CORE from './core.js';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, doc, setDoc, updateDoc, getDoc, deleteDoc, collection, onSnapshot, writeBatch, query, where } from 'firebase/firestore';
import { FIREBASE_CONFIG } from './config.js';

const clean = (d) => JSON.parse(JSON.stringify(d ?? null));
const newCode = (n = 6) => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; crypto.getRandomValues(new Uint8Array(n)).forEach((x) => { s += c[x % c.length]; }); return s; };
const newId = () => Date.now().toString(36) + newCode(5).toLowerCase();
const COLORS = ['#2F6F8F', '#B5602A', '#7A4FA0', '#2F7A56', '#A33B5B', '#55606B'];
const baseHome = (name, uid) => ({ name: name || '우리 집', owner: uid, cats: CORE.DEFAULT_CATS.map(([g, f, s]) => ({ g, f, s })), methods: CORE.DEFAULT_METHODS, budgets: {}, rules: {}, notes: {}, plans: [], updated: Date.now() });
// Firestore는 '목록 안의 목록'을 못 받아요 → cats는 {g,f,s} 객체 목록으로 저장
export const catsOf = (home) => (home && home.cats ? home.cats.map((c) => (Array.isArray(c) ? c : [c.g, c.f, c.s || []])) : CORE.DEFAULT_CATS);

function firebaseStore(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  let db; try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); } catch (e) { db = initializeFirestore(app, {}); }
  let uid = null, email = '', hid = null, unsubs = [];
  const H = () => doc(db, 'homes', hid);
  const stop = () => { unsubs.forEach((u) => { try { u(); } catch (e) { /* */ } }); unsubs = []; };
  return {
    mode: 'firebase',
    onAuth(cb) {
      return onAuthStateChanged(auth, async (u) => {
        if (!u) { uid = null; stop(); return cb(null); }
        if (!u.emailVerified) { try { await u.reload(); } catch (e) { /* */ } }
        const cur = auth.currentUser || u; uid = cur.uid; email = (cur.email || '').toLowerCase();
        cb({ uid, email, verified: !!cur.emailVerified });
      });
    },
    signIn: (e, p) => signInWithEmailAndPassword(auth, e, p),
    signUp: (e, p) => createUserWithEmailAndPassword(auth, e, p),
    signOut: () => { stop(); hid = null; return signOut(auth); },
    verify: () => auth.currentUser && sendEmailVerification(auth.currentUser),
    reset: (e) => sendPasswordResetEmail(auth, e),
    me: () => ({ uid, email }),
    async myHome() { const s = await getDoc(doc(db, 'users', uid)); return s.exists() ? s.data().hid || null : null; },
    async createHome(name, myName) {
      const id = 'h' + newId(), code = newCode(6), key = newCode(20);
      const b = writeBatch(db);
      b.set(doc(db, 'homes', id), { ...baseHome(name, uid), joinCode: code });
      b.set(doc(db, 'homes', id, 'members', uid), { name: myName || '나', role: 'parent', color: COLORS[0], email });
      b.set(doc(db, 'homes', id, 'secret', 'ingest'), { key });
      b.set(doc(db, 'joinCodes', code), { hid: id });
      b.set(doc(db, 'users', uid), { hid: id, name: myName || '' });
      await b.commit(); hid = id; return id;
    },
    async joinHome(code, myName, role) {
      code = String(code || '').trim().toUpperCase();
      const s = await getDoc(doc(db, 'joinCodes', code)); if (!s.exists()) throw new Error('초대 코드가 맞지 않아요');
      const id = s.data().hid;
      await setDoc(doc(db, 'homes', id, 'members', uid), { name: myName || '가족', role: role === 'child' ? 'child' : 'parent', color: COLORS[Math.floor(Math.random() * COLORS.length)], email, code });
      await setDoc(doc(db, 'users', uid), { hid: id, name: myName || '' });
      hid = id; return id;
    },
    // 화면에 자료 흘려보내기
    watch(id, cb) {
      stop(); hid = id; const st = { home: null, members: [], tx: [], assets: {}, inbox: [], me: null, key: '' };
      const emit = () => cb({ ...st });
      unsubs.push(onSnapshot(H(), (s) => { st.home = s.exists() ? s.data() : null; emit(); }, (e) => cb({ error: e })));
      unsubs.push(onSnapshot(collection(db, 'homes', hid, 'members'), (s) => {
        st.members = s.docs.map((d) => ({ uid: d.id, ...d.data() })); st.me = st.members.find((m) => m.uid === uid) || null; emit();
        // 역할이 정해지면 볼 수 있는 내역만 구독 (자녀는 내 것만)
        if (st.me && !st._tx) {
          st._tx = true;
          const q = st.me.role === 'child' ? query(collection(db, 'homes', hid, 'tx'), where('who', '==', uid)) : collection(db, 'homes', hid, 'tx');
          unsubs.push(onSnapshot(q, (s2) => { st.tx = s2.docs.map((d) => ({ id: d.id, ...d.data() })); emit(); }));
          if (st.me.role !== 'child') {
            unsubs.push(onSnapshot(collection(db, 'homes', hid, 'assets'), (s3) => { st.assets = Object.fromEntries(s3.docs.map((d) => [d.id, d.data()])); emit(); }));
            unsubs.push(onSnapshot(collection(db, 'homes', hid, 'inbox'), (s4) => { st.inbox = s4.docs.map((d) => ({ id: d.id, ...d.data() })); emit(); }));
            getDoc(doc(db, 'homes', hid, 'secret', 'ingest')).then((k) => { st.key = k.exists() ? k.data().key : ''; emit(); }).catch(() => {});
          }
        }
      }));
    },
    saveHome: (patch) => updateDoc(H(), clean({ ...patch, updated: Date.now() })),
    async addTx(list) {
      list = [].concat(list); const ids = [];
      for (let i = 0; i < list.length; i += 400) {
        const b = writeBatch(db);
        list.slice(i, i + 400).forEach((t) => { const id = t.id || newId(); ids.push(id); const { id: _x, ...rest } = t; b.set(doc(db, 'homes', hid, 'tx', id), clean({ who: uid, at: Date.now(), ...rest })); });
        await b.commit();
      }
      return ids;
    },
    updTx: (id, patch) => updateDoc(doc(db, 'homes', hid, 'tx', id), clean(patch)),
    delTx: (id) => deleteDoc(doc(db, 'homes', hid, 'tx', id)),
    async delTxMany(ids) { for (let i = 0; i < ids.length; i += 400) { const b = writeBatch(db); ids.slice(i, i + 400).forEach((id) => b.delete(doc(db, 'homes', hid, 'tx', id))); await b.commit(); } },
    saveAssets: (month, items) => setDoc(doc(db, 'homes', hid, 'assets', month), clean({ items, updated: Date.now() })),
    delInbox: (id) => deleteDoc(doc(db, 'homes', hid, 'inbox', id)),
    setMember: (u, patch) => updateDoc(doc(db, 'homes', hid, 'members', u), clean(patch)),
    removeMember: (u) => deleteDoc(doc(db, 'homes', hid, 'members', u)),
    async newKey() { const key = newCode(20); await setDoc(doc(db, 'homes', hid, 'secret', 'ingest'), { key }); return key; },
    async newJoinCode(old) { const code = newCode(6); await setDoc(doc(db, 'joinCodes', code), { hid }); await updateDoc(H(), { joinCode: code }); if (old) { try { await deleteDoc(doc(db, 'joinCodes', old)); } catch (e) { /* */ } } return code; },
    // 아이폰 단축어가 부르는 주소 (Firestore REST, 로그인 없이 inbox에만 쓰기)
    ingestUrl: () => `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/homes/${hid}/inbox?key=${config.apiKey}`,
    hid: () => hid,
  };
}

// ---------- 이 기기 전용 (시험 · 서버 설정 전) ----------
function localStore() {
  const KEY = 'mb-local-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  let S = load(); let cb = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('이 기기 저장 공간이 부족해요'); } cb && cb(view()); };
  const view = () => ({ home: S.home, members: S.members, me: S.members[0], tx: S.tx, assets: S.assets, inbox: [], key: '' });
  return {
    mode: 'local',
    onAuth(f) { setTimeout(() => f({ uid: 'me', email: '', verified: true }), 0); return () => {}; },
    signOut: async () => {}, me: () => ({ uid: 'me', email: '' }),
    async myHome() { return S ? 'local' : null; },
    async createHome(name, myName) { S = { home: { ...baseHome(name, 'me'), joinCode: '------' }, members: [{ uid: 'me', name: myName || '나', role: 'parent', color: COLORS[0] }], tx: [], assets: {} }; save(); return 'local'; },
    async joinHome() { throw new Error('시험 모드에서는 가족 연결을 할 수 없어요'); },
    watch(id, f) { cb = f; f(view()); },
    async saveHome(p) { S.home = { ...S.home, ...clean(p), updated: Date.now() }; save(); },
    async addTx(list) { list = [].concat(list); const ids = []; list.forEach((t) => { const id = t.id || newId(); ids.push(id); S.tx.push({ who: 'me', whoName: S.members[0].name, at: Date.now(), ...clean(t), id }); }); save(); return ids; },
    async updTx(id, p) { const t = S.tx.find((x) => x.id === id); if (t) Object.assign(t, clean(p)); save(); },
    async delTx(id) { S.tx = S.tx.filter((x) => x.id !== id); save(); },
    async delTxMany(ids) { const s = new Set(ids); S.tx = S.tx.filter((x) => !s.has(x.id)); save(); },
    async saveAssets(m, items) { S.assets[m] = { items: clean(items), updated: Date.now() }; save(); },
    async delInbox() {}, async setMember(u, p) { Object.assign(S.members[0], p); save(); }, async removeMember() {},
    async newKey() { return ''; }, async newJoinCode() { return ''; }, ingestUrl: () => '', hid: () => 'local',
    wipe() { localStorage.removeItem(KEY); S = null; },
  };
}

window.MB_CORE = CORE;
window.MB_STORE = FIREBASE_CONFIG ? firebaseStore(FIREBASE_CONFIG) : localStore();
window.MB_CATS = catsOf;
