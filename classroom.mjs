// CYCLOPS live classroom: a trainer runs a quiz on the projector, trainees answer on their phones.
// Rooms live in memory on the single server (a class lasts minutes, not days). The right answer of a
// question is never sent to players before it is revealed. Training only, never a certification.

const MAX_ROOMS = 40;
const MAX_PLAYERS = 300;
const MAX_QUESTIONS = 40;
const ROOM_TTL_MS = 4 * 60 * 60 * 1000; // a room with no activity for 4 hours is removed
const SECONDS = [10, 15, 20, 30, 45, 60, 90];

const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const pair = (v, max) => (Array.isArray(v) ? [text(v[0], max), text(v[1] == null ? v[0] : v[1], max)] : [text(v, max), text(v, max)]);

// Checks the questions sent by the trainer's screen. Returns null when they are not usable.
export function cleanQuestions(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_QUESTIONS) return null;
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object' || !Array.isArray(item.o)) return null;
    const q = pair(item.q, 400);
    const o = item.o.slice(0, 6).map((x) => pair(x, 200));
    const a = Number(item.a);
    if (!q[0] || o.length < 2 || o.some((x) => !x[0]) || !Number.isInteger(a) || a < 0 || a >= o.length) return null;
    out.push({ q, o, a, why: pair(item.why || '', 400) });
  }
  return out;
}

export function createClassrooms({ now = () => Date.now(), onFinish = () => {}, schedule = setTimeout, cancel = clearTimeout } = {}) {
  const rooms = new Map();

  function newCode() {
    for (let i = 0; i < 50; i++) {
      const code = String(100000 + Math.floor(Math.random() * 900000));
      if (!rooms.has(code)) return code;
    }
    throw Object.assign(new Error('No free room code. Try again.'), { status: 503 });
  }

  function sweep() {
    const t = now();
    for (const [code, room] of rooms) if (t - room.touched > ROOM_TTL_MS) close(room);
  }

  function close(room) {
    cancel(room.timer);
    for (const l of room.listeners) { try { l.end(); } catch { /* already gone */ } }
    room.listeners.clear();
    rooms.delete(room.code);
  }

  function get(code) {
    const room = rooms.get(String(code || '').trim());
    if (!room) throw Object.assign(new Error('No class with this code. Check the 6 digits.'), { status: 404 });
    room.touched = now();
    return room;
  }

  function create(host, input) {
    sweep();
    if (rooms.size >= MAX_ROOMS) throw Object.assign(new Error('Too many live classes are open. Try again later.'), { status: 503 });
    const questions = cleanQuestions(input && input.questions);
    if (!questions) throw Object.assign(new Error('The question set is not valid.'), { status: 400 });
    const seconds = SECONDS.includes(Number(input.seconds)) ? Number(input.seconds) : 20;
    const course = /^(UT|RT|MT|PT|VT|APVG|APL|APE)$/.test(String(input.course || '')) ? String(input.course) : null;
    const room = {
      code: newCode(), host, title: pair(input.title || 'CYCLOPS live class', 120), course, seconds, questions,
      phase: 'lobby', index: -1, qStart: 0, players: new Map(), listeners: new Set(), timer: null, touched: now(), finished: false
    };
    rooms.set(room.code, room);
    return room.code;
  }

  function join(user, code) {
    const room = get(code);
    if (user === room.host) return;
    if (!room.players.has(user)) {
      if (room.players.size >= MAX_PLAYERS) throw Object.assign(new Error('This class is full.'), { status: 409 });
      room.players.set(user, { score: 0, correct: 0, answers: new Map() });
    }
    push(room);
  }

  function answer(user, code, index, choice) {
    const room = get(code);
    const player = room.players.get(user);
    if (!player) throw Object.assign(new Error('Join the class first.'), { status: 403 });
    if (room.phase !== 'question' || Number(index) !== room.index) throw Object.assign(new Error('This question is closed.'), { status: 409 });
    if (player.answers.has(room.index)) throw Object.assign(new Error('You already answered.'), { status: 409 });
    const q = room.questions[room.index];
    const c = Number(choice);
    if (!Number.isInteger(c) || c < 0 || c >= q.o.length) throw Object.assign(new Error('Invalid answer.'), { status: 400 });
    const limit = room.seconds * 1000;
    const ms = Math.min(limit, Math.max(0, now() - room.qStart));
    const ok = c === q.a;
    const pts = ok ? 500 + Math.round(500 * (1 - ms / limit)) : 0; // right and fast scores more
    player.answers.set(room.index, { choice: c, ms, pts, ok });
    player.score += pts;
    if (ok) player.correct += 1;
    if ([...room.players.values()].every((p) => p.answers.has(room.index))) reveal(room);
    else push(room);
  }

  function reveal(room) {
    if (room.phase !== 'question') return;
    cancel(room.timer); room.timer = null;
    room.phase = 'reveal';
    push(room);
  }

  function startQuestion(room, index) {
    room.index = index; room.phase = 'question'; room.qStart = now();
    cancel(room.timer);
    room.timer = schedule(() => { if (rooms.has(room.code)) reveal(room); }, room.seconds * 1000 + 300);
    push(room);
  }

  function finish(room) {
    cancel(room.timer); room.timer = null;
    room.phase = 'end';
    if (!room.finished) {
      room.finished = true;
      const asked = room.index + 1; // ended early: only the questions really asked count
      const played = [...room.players].filter(([, p]) => p.answers.size > 0);
      if (asked > 0 && played.length) {
        try { onFinish({ code: room.code, course: room.course, asked, results: played.map(([user, p]) => ({ user, score: p.score, percent: Math.round(p.correct / asked * 100) })) }); } catch { /* saving is optional */ }
      }
    }
    push(room);
  }

  function control(user, code, action) {
    const room = get(code);
    if (user !== room.host) throw Object.assign(new Error('Only the trainer who opened this class can control it.'), { status: 403 });
    if (action === 'start' && room.phase === 'lobby') return startQuestion(room, 0);
    if (action === 'reveal' && room.phase === 'question') return reveal(room);
    if (action === 'next' && room.phase === 'reveal') return room.index + 1 < room.questions.length ? startQuestion(room, room.index + 1) : finish(room);
    if (action === 'end') return room.phase === 'end' || room.phase === 'lobby' ? close(room) : finish(room);
    throw Object.assign(new Error('That step is not possible now.'), { status: 409 });
  }

  function board(room) {
    return [...room.players].map(([user, p]) => ({ user, score: p.score, correct: p.correct })).sort((a, b) => b.score - a.score || a.user.localeCompare(b.user));
  }

  // What one person may see. Players never get the right answer before the reveal.
  function view(user, code) {
    const room = get(code);
    const isHost = user === room.host;
    const q = room.index >= 0 ? room.questions[room.index] : null;
    const open = room.phase === 'question' || room.phase === 'reveal';
    const shown = room.phase === 'reveal' || room.phase === 'end';
    const ranking = board(room);
    const player = room.players.get(user);
    const mine = player && room.index >= 0 ? player.answers.get(room.index) : null;
    const counts = q ? q.o.map((_, k) => [...room.players.values()].filter((p) => (p.answers.get(room.index) || {}).choice === k).length) : [];
    return {
      code: room.code, title: room.title, course: room.course, phase: room.phase, isHost, joined: Boolean(player),
      index: room.index, total: room.questions.length, seconds: room.seconds,
      remainingMs: room.phase === 'question' ? Math.max(0, room.seconds * 1000 - (now() - room.qStart)) : 0,
      question: open && q ? { q: q.q, o: q.o } : null,
      reveal: shown && q && room.phase !== 'end' ? { a: q.a, why: q.why, counts } : null,
      answered: q ? counts.reduce((s, n) => s + n, 0) : 0,
      players: room.players.size,
      leaderboard: (isHost || room.phase !== 'question' ? ranking : []).slice(0, isHost && room.phase === 'end' ? 300 : 10),
      me: player ? { score: player.score, correct: player.correct, rank: ranking.findIndex((r) => r.user === user) + 1, answer: mine ? { choice: mine.choice, ok: shown ? mine.ok : undefined, pts: shown ? mine.pts : undefined } : null } : null
    };
  }

  // listener: { user, send(view), end() }
  function subscribe(code, listener) {
    const room = get(code);
    room.listeners.add(listener);
    listener.send(view(listener.user, code));
    return () => room.listeners.delete(listener);
  }

  function push(room) {
    room.touched = now();
    for (const l of room.listeners) { try { l.send(view(l.user, room.code)); } catch { room.listeners.delete(l); } }
  }

  return { create, join, answer, control, view, subscribe, size: () => rooms.size };
}
