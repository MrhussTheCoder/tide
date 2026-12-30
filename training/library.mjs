// Tide's own library of small games, apps and sites. Every entry is a function of its options,
// so the same idea can be produced with other names, colors, sizes, speeds and rules.
// p = { title, bg, card, ink, accent, second, radius, speed, size, topic }

const doc = (p, css, body, js) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<style>
* { box-sizing: border-box; margin: 0; }
body { min-height: 100vh; background: ${p.bg}; color: ${p.ink}; font: 16px/1.5 system-ui, sans-serif; }
${css.trim()}
</style>
</head>
<body>
${body.trim()}
${js ? `<script>\n${js.trim()}\n</script>\n` : ''}</body>
</html>`;

const center = 'body { display: grid; place-content: center; justify-items: center; gap: 14px; padding: 16px; text-align: center; }';
const button = (p) => `button { padding: 10px 18px; border: 0; border-radius: ${p.radius}px; background: ${p.accent}; color: ${p.bg}; font: inherit; font-weight: 600; cursor: pointer; }`;
const field = (p) => `input, select, textarea { padding: 10px 14px; border: 1px solid ${p.second}; border-radius: ${p.radius}px; background: ${p.card}; color: ${p.ink}; font: inherit; }`;
const canvas = (p) => `canvas { max-width: 100%; max-height: 62vh; background: ${p.card}; border-radius: ${p.radius}px; touch-action: none; }`;
const panel = (p, width = 420) => `main { width: min(${width}px, 100%); margin: 0 auto; padding: 32px 20px; }`;

const game = (p, w, h, hint) => `<h1>${p.title}</h1>
<p>Score: <b id="score">0</b></p>
<canvas id="game" width="${w}" height="${h}"></canvas>
<p>${hint}</p>`;
const setup = `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');`;

export const LIBRARY = [
  { id: 'snake', kind: 'game', title: 'Snake', names: ['snake game', 'snake', 'classic nokia snake game'], make: (p) => {
    const n = p.size ?? 18, ms = { slow: 170, normal: 115, fast: 75 }[p.speed];
    return doc(p, `${center}\n${canvas(p)}`, game(p, n * 20, n * 20, 'Press an arrow key or swipe to start. Space restarts.'), `
${setup}
const cell = 20, count = ${n};
let snake, dir, next, food, score, over, started;

function placeFood() {
  do {
    food = { x: Math.floor(Math.random() * count), y: Math.floor(Math.random() * count) };
  } while (snake.some(s => s.x === food.x && s.y === food.y));
}
function reset() {
  snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  dir = next = { x: 1, y: 0 };
  score = 0;
  over = started = false;
  scoreEl.textContent = score;
  placeFood();
}
function turn(x, y) {
  if (over) return reset();
  started = true;
  if (x !== -dir.x || y !== -dir.y) next = { x, y };
}
function step() {
  if (over || !started) return;
  dir = next;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  ${p.wrap ? 'head.x = (head.x + count) % count;\n  head.y = (head.y + count) % count;\n  if (snake.some(s => s.x === head.x && s.y === head.y)) over = true;'
    : 'if (head.x < 0 || head.y < 0 || head.x >= count || head.y >= count || snake.some(s => s.x === head.x && s.y === head.y)) over = true;'}
  if (over) return draw();
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    scoreEl.textContent = ++score;
    placeFood();
  } else snake.pop();
  draw();
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.second}';
  ctx.beginPath();
  ctx.arc(food.x * cell + 10, food.y * cell + 10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '${p.accent}';
  for (const s of snake) ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2);
  if (over) {
    ctx.fillStyle = '${p.ink}';
    ctx.font = '24px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Game over', canvas.width / 2, canvas.height / 2);
  }
}
addEventListener('keydown', e => {
  const keys = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (keys[e.key]) { e.preventDefault(); turn(...keys[e.key]); }
  if (e.key === ' ') { e.preventDefault(); reset(); }
});
let start;
canvas.addEventListener('pointerdown', e => { start = e; });
canvas.addEventListener('pointerup', e => {
  const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
  if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy) || 1);
});
reset();
draw();
setInterval(step, ${ms});`); } },

  { id: 'pong', kind: 'game', title: 'Pong', names: ['pong game', 'pong', 'table tennis game'], make: (p) => doc(p, `${center}\n${canvas(p)}`, game(p, 560, 340, 'Move the mouse, your finger, or the arrow keys.'), `
${setup}
const paddle = { w: 10, h: 70 };
let player = 135, enemy = 135, score = 0, ball;

function serve() {
  ball = { x: 280, y: 170, dx: Math.random() < 0.5 ? ${{ slow: 3, normal: 4, fast: 6 }[p.speed]} : -${{ slow: 3, normal: 4, fast: 6 }[p.speed]}, dy: Math.random() * 4 - 2 };
}
function clamp(y) { return Math.max(0, Math.min(canvas.height - paddle.h, y)); }
function update() {
  ball.x += ball.dx;
  ball.y += ball.dy;
  enemy = clamp(enemy + Math.max(-3, Math.min(3, ball.y - enemy - paddle.h / 2)));
  if (ball.y < 7 || ball.y > canvas.height - 7) ball.dy *= -1;
  if (ball.dx < 0 && ball.x < 27 && ball.y > player && ball.y < player + paddle.h) {
    ball.dx *= -1.05;
    ball.dy += (ball.y - player - paddle.h / 2) * 0.08;
    scoreEl.textContent = ++score;
  }
  if (ball.dx > 0 && ball.x > canvas.width - 27 && ball.y > enemy && ball.y < enemy + paddle.h) ball.dx *= -1;
  if (ball.x < 0) { score = 0; scoreEl.textContent = score; serve(); }
  if (ball.x > canvas.width) { score += 5; scoreEl.textContent = score; serve(); }
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.accent}';
  ctx.fillRect(10, player, paddle.w, paddle.h);
  ctx.fillRect(canvas.width - 20, enemy, paddle.w, paddle.h);
  ctx.fillStyle = '${p.second}';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
  ctx.fill();
}
canvas.addEventListener('pointermove', e => {
  const box = canvas.getBoundingClientRect();
  player = clamp((e.clientY - box.top) * canvas.height / box.height - paddle.h / 2);
});
addEventListener('keydown', e => {
  if (e.key === 'ArrowUp') player = clamp(player - 28);
  if (e.key === 'ArrowDown') player = clamp(player + 28);
});
serve();
(function loop() { update(); draw(); requestAnimationFrame(loop); })();`) },

  { id: 'breakout', kind: 'game', title: 'Breakout', names: ['breakout game', 'brick breaker game', 'arkanoid style game'], make: (p) => {
    const rows = p.size ? Math.min(7, Math.max(3, Math.round(p.size / 4))) : 5, v = { slow: 3, normal: 4, fast: 5.5 }[p.speed];
    return doc(p, `${center}\n${canvas(p)}`, game(p, 480, 400, 'Move the paddle with the mouse, your finger, or the arrow keys.'), `
${setup}
const cols = 8, rows = ${rows}, brick = { w: 52, h: 18, gap: 6 };
let bricks, ball, paddle, score, state;

function reset() {
  bricks = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      bricks.push({ x: 11 + c * (brick.w + brick.gap), y: 36 + r * (brick.h + brick.gap) });
  ball = { x: 240, y: 320, dx: ${v * 0.7}, dy: -${v} };
  paddle = 200;
  score = 0;
  state = 'play';
  scoreEl.textContent = score;
}
function update() {
  if (state !== 'play') return;
  ball.x += ball.dx;
  ball.y += ball.dy;
  if (ball.x < 7 || ball.x > canvas.width - 7) ball.dx *= -1;
  if (ball.y < 7) ball.dy *= -1;
  if (ball.dy > 0 && ball.y > 368 && ball.y < 384 && ball.x > paddle && ball.x < paddle + 80) {
    ball.dy = -Math.abs(ball.dy);
    ball.dx = (ball.x - paddle - 40) * 0.12;
  }
  const hit = bricks.findIndex(b => ball.x > b.x && ball.x < b.x + brick.w && ball.y > b.y && ball.y < b.y + brick.h);
  if (hit >= 0) {
    bricks.splice(hit, 1);
    ball.dy *= -1;
    scoreEl.textContent = ++score;
  }
  if (ball.y > canvas.height) state = 'Game over';
  if (!bricks.length) state = 'You win!';
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.second}';
  for (const b of bricks) ctx.fillRect(b.x, b.y, brick.w, brick.h);
  ctx.fillStyle = '${p.accent}';
  ctx.fillRect(paddle, 376, 80, 10);
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
  ctx.fill();
  if (state !== 'play') {
    ctx.fillStyle = '${p.ink}';
    ctx.font = '24px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(state + ' Tap to play again', canvas.width / 2, 220);
  }
}
const move = x => { paddle = Math.max(0, Math.min(canvas.width - 80, x)); };
canvas.addEventListener('pointermove', e => {
  const box = canvas.getBoundingClientRect();
  move((e.clientX - box.left) * canvas.width / box.width - 40);
});
canvas.addEventListener('pointerdown', () => { if (state !== 'play') reset(); });
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') move(paddle - 32);
  if (e.key === 'ArrowRight') move(paddle + 32);
});
reset();
(function loop() { update(); draw(); requestAnimationFrame(loop); })();`); } },

  { id: 'flappy', kind: 'game', title: 'Flappy Bird', names: ['flappy bird game', 'flappy bird clone', 'flying bird game'], make: (p) => doc(p, `${center}\n${canvas(p)}`, game(p, 360, 480, 'Tap, click or press space to flap.'), `
${setup}
const gap = ${{ slow: 165, normal: 140, fast: 120 }[p.speed]}, speed = ${{ slow: 1.8, normal: 2.4, fast: 3.4 }[p.speed]};
let bird, pipes, frame, score, over;

function reset() {
  bird = { y: 220, v: 0 };
  pipes = [];
  frame = score = 0;
  over = false;
  scoreEl.textContent = score;
}
function flap() { if (over) reset(); else bird.v = -6.5; }
function update() {
  if (over || (!frame && !bird.v)) return;
  bird.v += 0.35;
  bird.y += bird.v;
  if (frame++ % 95 === 0) pipes.push({ x: 360, top: 50 + Math.random() * 230 });
  for (const pipe of pipes) {
    pipe.x -= speed;
    if (!pipe.done && pipe.x < 30) { pipe.done = true; scoreEl.textContent = ++score; }
    if (pipe.x < 92 && pipe.x > 20 && (bird.y < pipe.top + 12 || bird.y > pipe.top + gap - 12)) over = true;
  }
  pipes = pipes.filter(pipe => pipe.x > -60);
  if (bird.y > 468 || bird.y < 0) over = true;
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.accent}';
  for (const pipe of pipes) {
    ctx.fillRect(pipe.x, 0, 50, pipe.top);
    ctx.fillRect(pipe.x, pipe.top + gap, 50, canvas.height);
  }
  ctx.fillStyle = '${p.second}';
  ctx.beginPath();
  ctx.arc(80, bird.y, 12, 0, Math.PI * 2);
  ctx.fill();
  if (over) {
    ctx.fillStyle = '${p.ink}';
    ctx.font = '22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Game over. Tap to retry', canvas.width / 2, 230);
  }
}
canvas.addEventListener('pointerdown', flap);
addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); flap(); } });
reset();
(function loop() { update(); draw(); requestAnimationFrame(loop); })();`) },

  { id: 'shooter', kind: 'game', title: 'Space Shooter', names: ['space shooter game', 'space invaders style game', 'spaceship shooting game', 'asteroid shooting game'], make: (p) => doc(p, `${center}\n${canvas(p)}`, game(p, 420, 480, 'Move with the mouse, your finger, or the arrow keys. The ship fires by itself.'), `
${setup}
let ship, shots, rocks, frame, score, over;

function reset() {
  ship = 210;
  shots = [];
  rocks = [];
  frame = score = 0;
  over = false;
  scoreEl.textContent = score;
}
function update() {
  if (over) return;
  frame++;
  if (frame % 14 === 0) shots.push({ x: ship, y: 430 });
  if (frame % ${{ slow: 50, normal: 34, fast: 22 }[p.speed]} === 0) rocks.push({ x: 20 + Math.random() * 380, y: -20, r: 10 + Math.random() * 14, v: 1.5 + Math.random() * 2 + score / 40 });
  shots.forEach(s => { s.y -= 8; });
  rocks.forEach(r => { r.y += r.v; });
  for (const r of rocks) {
    const shot = shots.find(s => Math.hypot(s.x - r.x, s.y - r.y) < r.r + 4);
    if (shot) {
      shot.y = -99;
      r.gone = true;
      scoreEl.textContent = ++score;
    }
    if (r.y > 500 || Math.hypot(ship - r.x, 445 - r.y) < r.r + 12) over = true;
  }
  shots = shots.filter(s => s.y > -10);
  rocks = rocks.filter(r => !r.gone);
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.accent}';
  ctx.beginPath();
  ctx.moveTo(ship, 430);
  ctx.lineTo(ship - 14, 460);
  ctx.lineTo(ship + 14, 460);
  ctx.fill();
  for (const s of shots) ctx.fillRect(s.x - 2, s.y, 4, 10);
  ctx.fillStyle = '${p.second}';
  for (const r of rocks) {
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (over) {
    ctx.fillStyle = '${p.ink}';
    ctx.font = '22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Game over. Tap to retry', canvas.width / 2, 230);
  }
}
const move = x => { ship = Math.max(14, Math.min(406, x)); };
canvas.addEventListener('pointermove', e => {
  const box = canvas.getBoundingClientRect();
  move((e.clientX - box.left) * canvas.width / box.width);
});
canvas.addEventListener('pointerdown', () => { if (over) reset(); });
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') move(ship - 26);
  if (e.key === 'ArrowRight') move(ship + 26);
  if (e.key === ' ' && over) reset();
});
reset();
(function loop() { update(); draw(); requestAnimationFrame(loop); })();`) },

  { id: 'platformer', kind: 'game', title: 'Sky Jumper', names: ['platformer game', 'jumping game', 'endless runner game', 'dino run game'], make: (p) => doc(p, `${center}\n${canvas(p)}`, game(p, 560, 260, 'Press space or tap to jump over the blocks.'), `
${setup}
const ground = 210;
let hero, blocks, frame, score, speed, over;

function reset() {
  hero = { y: ground, v: 0 };
  blocks = [];
  frame = score = 0;
  speed = ${{ slow: 3.5, normal: 5, fast: 7 }[p.speed]};
  over = false;
  scoreEl.textContent = score;
}
function jump() {
  if (over) return reset();
  if (hero.y === ground) hero.v = -11;
}
function update() {
  if (over) return;
  hero.v += 0.6;
  hero.y = Math.min(ground, hero.y + hero.v);
  if (--frame < 0) {
    blocks.push({ x: 560, h: 20 + Math.random() * 28 });
    frame = 55 + Math.random() * 60;
  }
  for (const b of blocks) {
    b.x -= speed;
    if (b.x < 74 && b.x > 28 && hero.y > ground + 24 - b.h) over = true;
    if (!b.done && b.x < 28) {
      b.done = true;
      scoreEl.textContent = ++score;
      speed += 0.08;
    }
  }
  blocks = blocks.filter(b => b.x > -30);
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '${p.ink}';
  ctx.fillRect(0, ground + 24, canvas.width, 2);
  ctx.fillStyle = '${p.accent}';
  ctx.fillRect(50, hero.y, 24, 24);
  ctx.fillStyle = '${p.second}';
  for (const b of blocks) ctx.fillRect(b.x, ground + 24 - b.h, 22, b.h);
  if (over) {
    ctx.fillStyle = '${p.ink}';
    ctx.font = '22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Game over. Tap to retry', canvas.width / 2, 110);
  }
}
canvas.addEventListener('pointerdown', jump);
addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jump(); } });
reset();
(function loop() { update(); draw(); requestAnimationFrame(loop); })();`) },

  { id: 'memory', kind: 'game', title: 'Memory Match', names: ['memory game', 'memory card matching game', 'matching pairs game'], make: (p) => doc(p, `
${center}
${button(p)}
#board { display: grid; grid-template-columns: repeat(4, 72px); gap: 10px; }
.card { width: 72px; height: 72px; padding: 0; font-size: 30px; background: ${p.card}; color: ${p.ink}; }
.card.open { background: ${p.accent}; }
.card.done { opacity: 0.45; }`, `
<h1>${p.title}</h1>
<p>Moves: <b id="moves">0</b></p>
<div id="board"></div>
<button id="again">New game</button>`, `
const icons = ${p.topic === 'animals' ? "['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐙', '🦉']" : p.topic === 'food' ? "['🍎', '🍕', '🍩', '🍇', '🥕', '🍔', '🍓', '🥑']" : "['⭐', '🌙', '⚡', '🔥', '🌊', '🍀', '🎵', '💎']"};
const board = document.getElementById('board');
const movesEl = document.getElementById('moves');
let open, moves, found;

function start() {
  open = [];
  moves = found = 0;
  movesEl.textContent = 0;
  const deck = [...icons, ...icons];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  board.replaceChildren(...deck.map(icon => {
    const card = document.createElement('button');
    card.className = 'card';
    card.setAttribute('aria-label', 'Hidden card');
    card.onclick = () => flip(card, icon);
    return card;
  }));
}
function flip(card, icon) {
  if (open.length === 2 || card.classList.contains('open')) return;
  card.classList.add('open');
  card.textContent = icon;
  open.push({ card, icon });
  if (open.length < 2) return;
  movesEl.textContent = ++moves;
  const [a, b] = open;
  if (a.icon === b.icon) {
    a.card.classList.add('done');
    b.card.classList.add('done');
    open = [];
    if (++found === icons.length) movesEl.textContent = moves + '. You won!';
  } else setTimeout(() => {
    for (const o of open) {
      o.card.classList.remove('open');
      o.card.textContent = '';
    }
    open = [];
  }, 700);
}
document.getElementById('again').onclick = start;
start();`) },

  { id: 'tictactoe', kind: 'game', title: 'Tic Tac Toe', names: ['tic tac toe game', 'tic-tac-toe', 'noughts and crosses game'], make: (p) => doc(p, `
${center}
${button(p)}
#board { display: grid; grid-template-columns: repeat(3, 92px); gap: 8px; }
.cell { height: 92px; font-size: 42px; background: ${p.card}; color: ${p.accent}; }
.cell.o { color: ${p.second}; }`, `
<h1>${p.title}</h1>
<p id="status">Your turn (X)</p>
<div id="board"></div>
<button id="again">New game</button>`, `
const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const board = document.getElementById('board');
const statusEl = document.getElementById('status');
let cells, over;

const winner = who => lines.some(l => l.every(i => cells[i] === who));
const free = () => cells.map((c, i) => c ? -1 : i).filter(i => i >= 0);

function draw() {
  board.replaceChildren(...cells.map((mark, i) => {
    const b = document.createElement('button');
    b.className = 'cell ' + mark.toLowerCase();
    b.textContent = mark;
    b.setAttribute('aria-label', 'Square ' + (i + 1) + ' ' + mark);
    b.onclick = () => play(i);
    return b;
  }));
}
function best() {
  for (const who of ['O', 'X'])
    for (const i of free()) {
      cells[i] = who;
      const wins = winner(who);
      cells[i] = '';
      if (wins) return i;
    }
  if (!cells[4]) return 4;
  const left = free();
  return left[Math.floor(Math.random() * left.length)];
}
function finish(text) { over = true; statusEl.textContent = text; draw(); }
function play(i) {
  if (over || cells[i]) return;
  cells[i] = 'X';
  if (winner('X')) return finish('You win!');
  if (!free().length) return finish('Draw');
  cells[best()] = 'O';
  if (winner('O')) return finish('Computer wins');
  draw();
}
function start() {
  cells = Array(9).fill('');
  over = false;
  statusEl.textContent = 'Your turn (X)';
  draw();
}
document.getElementById('again').onclick = start;
start();`) },

  { id: '2048', kind: 'game', title: '2048', names: ['2048 game', '2048 clone', 'number merging puzzle game'], make: (p) => doc(p, `
${center}
${button(p)}
#board { display: grid; grid-template-columns: repeat(4, 74px); gap: 8px; padding: 8px; background: ${p.card}; border-radius: ${p.radius}px; touch-action: none; }
.tile { height: 74px; display: grid; place-content: center; border-radius: ${Math.min(p.radius, 14)}px; font-size: 24px; font-weight: 700; background: ${p.bg}; }`, `
<h1>${p.title}</h1>
<p>Score: <b id="score">0</b></p>
<div id="board"></div>
<p>Arrow keys or swipe to join equal numbers.</p>
<button id="again">New game</button>`, `
const board = document.getElementById('board');
const scoreEl = document.getElementById('score');
let grid, score;

function add() {
  const empty = grid.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  if (empty.length) grid[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4;
}
function slide(row) {
  const v = row.filter(Boolean);
  for (let i = 0; i < v.length - 1; i++)
    if (v[i] === v[i + 1]) { v[i] *= 2; score += v[i]; v.splice(i + 1, 1); }
  while (v.length < 4) v.push(0);
  return v;
}
function move(dir) {
  const before = grid.join();
  for (let n = 0; n < 4; n++) {
    let at = [0, 1, 2, 3].map(k => dir === 'left' || dir === 'right' ? n * 4 + k : k * 4 + n);
    if (dir === 'right' || dir === 'down') at = at.reverse();
    slide(at.map(i => grid[i])).forEach((v, k) => { grid[at[k]] = v; });
  }
  if (grid.join() !== before) { add(); draw(); }
}
function draw() {
  scoreEl.textContent = score;
  board.replaceChildren(...grid.map(v => {
    const t = document.createElement('div');
    t.className = 'tile';
    t.textContent = v || '';
    if (v) {
      t.style.background = v > 64 ? '${p.second}' : '${p.accent}';
      t.style.color = '${p.bg}';
      t.style.opacity = 0.55 + Math.min(0.45, Math.log2(v) * 0.06);
    }
    return t;
  }));
}
function start() { grid = Array(16).fill(0); score = 0; add(); add(); draw(); }
addEventListener('keydown', e => {
  const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
  if (dir) { e.preventDefault(); move(dir); }
});
let from;
board.addEventListener('pointerdown', e => { from = e; });
board.addEventListener('pointerup', e => {
  const dx = e.clientX - from.clientX, dy = e.clientY - from.clientY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
document.getElementById('again').onclick = start;
start();`) },

  { id: 'clicker', kind: 'game', title: 'Star Clicker', names: ['clicker game', 'idle clicker game', 'cookie clicker style game'], make: (p) => doc(p, `
${center}
${button(p)}
#big { width: 150px; height: 150px; border-radius: 50%; font-size: 60px; }
#big:active { transform: scale(0.95); }
#shop { display: grid; gap: 8px; }
#shop button { background: ${p.card}; color: ${p.ink}; }
#shop button:disabled { opacity: 0.45; }`, `
<h1>${p.title}</h1>
<p><b id="count">0</b> points, <span id="rate">0</span> per second</p>
<button id="big" aria-label="Collect">★</button>
<div id="shop"></div>`, `
const items = [
  { name: 'Helper', cost: 15, gain: 1 },
  { name: 'Machine', cost: 100, gain: 8 },
  { name: 'Factory', cost: 600, gain: 50 }
];
const shop = document.getElementById('shop');
let points = 0, rate = 0;

for (const item of items) {
  item.button = document.createElement('button');
  item.button.onclick = () => {
    points -= item.cost;
    rate += item.gain;
    item.cost = Math.ceil(item.cost * 1.25);
    draw();
  };
  shop.append(item.button);
}
function draw() {
  document.getElementById('count').textContent = Math.floor(points);
  document.getElementById('rate').textContent = rate;
  for (const item of items) {
    item.button.textContent = item.name + ': ' + item.cost + ' points, +' + item.gain + ' per second';
    item.button.disabled = points < item.cost;
  }
}
document.getElementById('big').onclick = () => { points++; draw(); };
setInterval(() => { points += rate / 10; draw(); }, 100);
draw();`) },

  { id: 'quiz', kind: 'game', title: 'Quick Quiz', names: ['quiz app', 'trivia quiz game', 'multiple choice quiz'], make: (p) => doc(p, `
${center}
${button(p)}
#options { display: grid; gap: 10px; width: min(360px, 90vw); }
#options button { background: ${p.card}; color: ${p.ink}; }
#options button.right { background: ${p.accent}; color: ${p.bg}; }
#options button.wrong { background: ${p.second}; color: ${p.bg}; }`, `
<h1>${p.title}</h1>
<p id="progress"></p>
<h2 id="question"></h2>
<div id="options"></div>
<button id="next" hidden>Next</button>`, `
const questions = [
  { q: 'Which planet is the largest?', a: ['Jupiter', 'Mars', 'Venus', 'Earth'] },
  { q: 'What gas do plants take in?', a: ['Carbon dioxide', 'Oxygen', 'Helium', 'Neon'] },
  { q: 'How many sides does a hexagon have?', a: ['6', '5', '7', '8'] },
  { q: 'What is the chemical symbol for gold?', a: ['Au', 'Ag', 'Go', 'Fe'] }
];
const el = id => document.getElementById(id);
let at = 0, score = 0;

function show() {
  if (at === questions.length) {
    el('question').textContent = 'You got ' + score + ' of ' + questions.length;
    el('progress').textContent = 'Finished';
    el('options').replaceChildren();
    el('next').textContent = 'Play again';
    el('next').hidden = false;
    return;
  }
  const { q, a } = questions[at];
  el('progress').textContent = 'Question ' + (at + 1) + ' of ' + questions.length;
  el('question').textContent = q;
  el('next').hidden = true;
  const buttons = [...a].sort(() => Math.random() - 0.5).map(text => {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => {
      if (text === a[0]) score++;
      for (const other of buttons) {
        other.disabled = true;
        if (other.textContent === a[0]) other.className = 'right';
      }
      if (text !== a[0]) b.className = 'wrong';
      el('next').hidden = false;
    };
    return b;
  });
  el('options').replaceChildren(...buttons);
}
el('next').onclick = () => {
  if (at === questions.length) { at = score = 0; el('next').textContent = 'Next'; } else at++;
  show();
};
show();`) },

  { id: 'todo', kind: 'app', title: 'My Tasks', names: ['to-do list app', 'todo app', 'task manager app', 'checklist app'], make: (p) => doc(p, `
${panel(p)}
${button(p)}
${field(p)}
form { display: flex; gap: 8px; margin: 20px 0; }
form input { flex: 1; min-width: 0; }
ul { list-style: none; padding: 0; display: grid; gap: 8px; }
li { display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: ${p.card}; border-radius: ${p.radius}px; }
li span { flex: 1; overflow-wrap: anywhere; }
li.done span { text-decoration: line-through; opacity: 0.55; }
li button { background: none; color: ${p.second}; padding: 4px 8px; }`, `
<main>
  <h1>${p.title}</h1>
  <p id="left"></p>
  <form id="form">
    <input id="text" placeholder="Add a task" aria-label="Task" required>
    <button>Add</button>
  </form>
  <ul id="list"></ul>
</main>`, `
const list = document.getElementById('list');
let tasks = [];
try { tasks = JSON.parse(localStorage.getItem('tasks')) || []; } catch {}

function save() {
  try { localStorage.setItem('tasks', JSON.stringify(tasks)); } catch {}
  draw();
}
function draw() {
  document.getElementById('left').textContent = tasks.filter(t => !t.done).length + ' left to do';
  list.replaceChildren(...tasks.map(task => {
    const li = document.createElement('li');
    li.className = task.done ? 'done' : '';
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = task.done;
    check.onchange = () => { task.done = check.checked; save(); };
    const text = document.createElement('span');
    text.textContent = task.text;
    const remove = document.createElement('button');
    remove.textContent = 'Delete';
    remove.onclick = () => { tasks = tasks.filter(t => t !== task); save(); };
    li.append(check, text, remove);
    return li;
  }));
}
document.getElementById('form').onsubmit = e => {
  e.preventDefault();
  const input = document.getElementById('text');
  if (!input.value.trim()) return;
  tasks.push({ text: input.value.trim(), done: false });
  input.value = '';
  save();
};
draw();`) },

  { id: 'calculator', kind: 'app', title: 'Calculator', names: ['calculator', 'calculator app', 'simple calculator'], make: (p) => doc(p, `
${center}
${button(p)}
#calc { width: 300px; padding: 18px; background: ${p.card}; border-radius: ${p.radius + 8}px; }
#screen { width: 100%; padding: 12px; text-align: right; font-size: 34px; overflow-x: auto; }
#keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
#keys button { height: 56px; padding: 0; font-size: 20px; background: ${p.bg}; color: ${p.ink}; }
#keys .op { background: ${p.accent}; color: ${p.bg}; }`, `
<h1>${p.title}</h1>
<div id="calc">
  <div id="screen" aria-live="polite">0</div>
  <div id="keys"></div>
</div>`, `
const screen = document.getElementById('screen');
let first = null, op = null, text = '0', fresh = true;

const run = {
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  '÷': (a, b) => b === 0 ? NaN : a / b
};
function press(key) {
  if (/[0-9.]/.test(key)) {
    if (fresh) { text = key === '.' ? '0.' : key; fresh = false; }
    else if (key !== '.' || !text.includes('.')) text += key;
  } else if (key === 'C') {
    first = op = null;
    text = '0';
    fresh = true;
  } else if (key === '±') text = String(-text);
  else if (key === '%') text = String(text / 100);
  else {
    if (op && !fresh) {
      const result = run[op](first, Number(text));
      text = Number.isFinite(result) ? String(+result.toPrecision(12)) : 'Error';
    }
    first = Number(text);
    op = key === '=' ? null : key;
    fresh = true;
  }
  screen.textContent = text;
}
for (const key of ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '=']) {
  const b = document.createElement('button');
  b.textContent = key;
  if ('÷×−+='.includes(key)) b.className = 'op';
  if (key === '0') b.style.gridColumn = 'span 2';
  b.onclick = () => press(key);
  document.getElementById('keys').append(b);
}
addEventListener('keydown', e => {
  const key = { '*': '×', '/': '÷', '-': '−', Enter: '=', Escape: 'C' }[e.key] || e.key;
  if (/^[0-9.+=%C×÷−]$/.test(key)) { e.preventDefault(); press(key); }
});`) },

  { id: 'timer', kind: 'app', title: 'Focus Timer', names: ['pomodoro timer', 'countdown timer', 'focus timer app', 'timer app'], make: (p) => doc(p, `
${center}
${button(p)}
#time { font-size: 84px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.1; }
#bar { width: 280px; height: 8px; border-radius: 9px; background: ${p.card}; overflow: hidden; }
#fill { height: 100%; background: ${p.accent}; }
.quiet { background: ${p.card}; color: ${p.ink}; }`, `
<h1>${p.title}</h1>
<p id="mode">Focus</p>
<div id="time" role="timer"></div>
<div id="bar"><div id="fill"></div></div>
<div><button id="go">Start</button> <button id="reset" class="quiet">Reset</button></div>`, `
const lengths = { Focus: ${p.minutes ?? 25} * 60, Break: ${p.minutes && p.minutes < 10 ? 1 : 5} * 60 };
const el = id => document.getElementById(id);
let mode = 'Focus', left = lengths.Focus, ends = null;

function draw() {
  const s = Math.ceil(left);
  el('time').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  el('fill').style.width = 100 * (1 - left / lengths[mode]) + '%';
  el('mode').textContent = mode;
  el('go').textContent = ends ? 'Pause' : 'Start';
}
el('go').onclick = () => {
  ends = ends ? null : Date.now() + left * 1000;
  draw();
};
el('reset').onclick = () => {
  ends = null;
  mode = 'Focus';
  left = lengths.Focus;
  draw();
};
setInterval(() => {
  if (!ends) return;
  left = Math.max(0, (ends - Date.now()) / 1000);
  if (left === 0) {
    mode = mode === 'Focus' ? 'Break' : 'Focus';
    left = lengths[mode];
    ends = null;
  }
  draw();
}, 200);
draw();`) },

  { id: 'notes', kind: 'app', title: 'Quick Notes', names: ['notes app', 'note taking app', 'sticky notes app'], make: (p) => doc(p, `
${panel(p, 860)}
${button(p)}
#notes { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; margin-top: 20px; }
.note { padding: 14px; background: ${p.card}; border-radius: ${p.radius}px; }
textarea { width: 100%; height: 130px; border: 0; outline: 0; resize: vertical; background: none; color: inherit; font: inherit; }
.note button { background: none; color: ${p.second}; padding: 2px 0; }`, `
<main>
  <h1>${p.title}</h1>
  <button id="add">New note</button>
  <div id="notes"></div>
</main>`, `
const host = document.getElementById('notes');
let notes = [];
try { notes = JSON.parse(localStorage.getItem('notes')) || []; } catch {}
if (!notes.length) notes = [{ text: 'Click here to write.' }];

function save() { try { localStorage.setItem('notes', JSON.stringify(notes)); } catch {} }
function draw() {
  host.replaceChildren(...notes.map(note => {
    const card = document.createElement('div');
    card.className = 'note';
    const area = document.createElement('textarea');
    area.value = note.text;
    area.setAttribute('aria-label', 'Note');
    area.oninput = () => { note.text = area.value; save(); };
    const remove = document.createElement('button');
    remove.textContent = 'Delete';
    remove.onclick = () => { notes = notes.filter(n => n !== note); save(); draw(); };
    card.append(area, remove);
    return card;
  }));
}
document.getElementById('add').onclick = () => {
  notes.unshift({ text: '' });
  save();
  draw();
  host.querySelector('textarea').focus();
};
draw();`) },

  { id: 'expenses', kind: 'app', title: 'Spending', names: ['expense tracker', 'budget tracker app', 'spending tracker'], make: (p) => doc(p, `
${panel(p, 480)}
${button(p)}
${field(p)}
form { display: grid; grid-template-columns: 1fr 100px auto; gap: 8px; margin: 20px 0; }
form input { min-width: 0; }
#total { font-size: 40px; font-weight: 700; color: ${p.accent}; }
li { display: flex; justify-content: space-between; padding: 11px 0; border-bottom: 1px solid ${p.card}; }
ul { list-style: none; padding: 0; }`, `
<main>
  <h1>${p.title}</h1>
  <div id="total"></div>
  <form id="form">
    <input id="name" placeholder="What was it?" aria-label="Name" required>
    <input id="amount" type="number" min="0.01" step="0.01" placeholder="0.00" aria-label="Amount" required>
    <button>Add</button>
  </form>
  <ul id="list"></ul>
</main>`, `
const money = n => n.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
let items = [];
try { items = JSON.parse(localStorage.getItem('spending')) || []; } catch {}

function draw() {
  document.getElementById('total').textContent = money(items.reduce((sum, i) => sum + i.amount, 0));
  document.getElementById('list').replaceChildren(...items.map(i => {
    const li = document.createElement('li');
    const name = document.createElement('span'), amount = document.createElement('b');
    name.textContent = i.name;
    amount.textContent = money(i.amount);
    li.append(name, amount);
    return li;
  }));
}
document.getElementById('form').onsubmit = e => {
  e.preventDefault();
  const amount = Number(document.getElementById('amount').value);
  items.unshift({ name: document.getElementById('name').value.trim(), amount });
  try { localStorage.setItem('spending', JSON.stringify(items)); } catch {}
  e.target.reset();
  draw();
};
draw();`) },

  { id: 'draw', kind: 'app', title: 'Sketch Pad', names: ['drawing app', 'paint app', 'sketch pad'], make: (p) => doc(p, `
${center}
${button(p)}
canvas { max-width: 100%; background: #fff; border-radius: ${p.radius}px; touch-action: none; cursor: crosshair; }
.bar { display: flex; gap: 12px; align-items: center; }`, `
<h1>${p.title}</h1>
<div class="bar">
  <input id="color" type="color" value="${p.accent}" aria-label="Color">
  <input id="size" type="range" min="1" max="40" value="6" aria-label="Brush size">
  <button id="clear">Clear</button>
</div>
<canvas id="pad" width="640" height="420"></canvas>`, `
const pad = document.getElementById('pad');
const ctx = pad.getContext('2d');
let last = null;

function point(e) {
  const box = pad.getBoundingClientRect();
  return { x: (e.clientX - box.left) * pad.width / box.width, y: (e.clientY - box.top) * pad.height / box.height };
}
function line(to) {
  ctx.strokeStyle = document.getElementById('color').value;
  ctx.lineWidth = document.getElementById('size').value;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(last.x, last.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  last = to;
}
pad.addEventListener('pointerdown', e => {
  pad.setPointerCapture(e.pointerId);
  last = point(e);
  line(last);
});
pad.addEventListener('pointermove', e => { if (last) line(point(e)); });
pad.addEventListener('pointerup', () => { last = null; });
document.getElementById('clear').onclick = () => ctx.clearRect(0, 0, pad.width, pad.height);`) },

  { id: 'converter', kind: 'app', title: 'Unit Converter', names: ['unit converter', 'length converter app', 'measurement converter'], make: (p) => doc(p, `
${center}
${field(p)}
.row { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.row input { width: 170px; font-size: 20px; }
output { font-size: 34px; font-weight: 700; color: ${p.accent}; }`, `
<h1>${p.title}</h1>
<div class="row">
  <input id="value" type="number" value="1" aria-label="Value">
  <select id="from" aria-label="From"></select>
  <select id="to" aria-label="To"></select>
</div>
<output id="result"></output>`, `
const meters = { Meters: 1, Kilometers: 1000, Centimeters: 0.01, Miles: 1609.344, Yards: 0.9144, Feet: 0.3048, Inches: 0.0254 };
const el = id => document.getElementById(id);

for (const id of ['from', 'to'])
  for (const unit of Object.keys(meters)) el(id).add(new Option(unit));
el('to').value = 'Feet';

function convert() {
  const result = el('value').value * meters[el('from').value] / meters[el('to').value];
  el('result').textContent = +result.toPrecision(7) + ' ' + el('to').value.toLowerCase();
}
for (const id of ['value', 'from', 'to']) el(id).addEventListener('input', convert);
convert();`) },

  { id: 'password', kind: 'app', title: 'Password Maker', names: ['password generator', 'random password generator app'], make: (p) => doc(p, `
${center}
${button(p)}
#out { font: 600 22px ui-monospace, monospace; padding: 16px 20px; background: ${p.card}; border-radius: ${p.radius}px; overflow-wrap: anywhere; max-width: 420px; }`, `
<h1>${p.title}</h1>
<div id="out"></div>
<label>Length: <b id="n">16</b><br><input id="length" type="range" min="8" max="40" value="16"></label>
<label><input id="symbols" type="checkbox" checked> Include symbols</label>
<div><button id="make">New password</button> <button id="copy">Copy</button></div>`, `
const el = id => document.getElementById(id);

function make() {
  let set = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  if (el('symbols').checked) set += '!@#$%^&*-_=+?';
  const limit = 256 - 256 % set.length;
  let out = '';
  while (out.length < el('length').value) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < limit) out += set[byte % set.length];
  }
  el('n').textContent = el('length').value;
  el('out').textContent = out;
}
el('make').onclick = el('length').oninput = el('symbols').onchange = make;
el('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(el('out').textContent); el('copy').textContent = 'Copied'; }
  catch { el('copy').textContent = 'Select and copy it by hand'; }
  setTimeout(() => { el('copy').textContent = 'Copy'; }, 1500);
};
make();`) },

  { id: 'landing', kind: 'site', title: 'Harbor Coffee', names: ['landing page', 'website', 'business website', 'home page'], make: (p) => {
    const t = SITES[p.topic] ?? SITES.product;
    return doc(p, `
nav, section, footer { max-width: 1040px; margin: 0 auto; padding: 22px; }
nav { display: flex; justify-content: space-between; align-items: center; }
nav b { font-size: 20px; }
a { color: inherit; }
.button { display: inline-block; padding: 13px 26px; border-radius: ${p.radius}px; background: ${p.accent}; color: ${p.bg}; text-decoration: none; font-weight: 600; }
.hero { padding: 90px 22px; }
.hero h1 { font-size: clamp(38px, 7vw, 68px); line-height: 1.06; max-width: 14ch; margin-bottom: 18px; }
.hero p { max-width: 46ch; font-size: 19px; margin-bottom: 28px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 18px; margin-top: 22px; }
.grid div { padding: 24px; background: ${p.card}; border-radius: ${p.radius}px; }
.grid h3 { color: ${p.accent}; margin-bottom: 6px; }`, `
<nav><b>${p.title}</b><a href="#contact">Contact</a></nav>
<section class="hero">
  <h1>${t.head}</h1>
  <p>${t.text}</p>
  <a class="button" href="#more">${t.action}</a>
</section>
<section id="more">
  <h2>${t.more}</h2>
  <div class="grid">
${t.cards.map(([h, d]) => `    <div><h3>${h}</h3><p>${d}</p></div>`).join('\n')}
  </div>
</section>
<section id="contact">
  <h2>Get in touch</h2>
  <p>Write to <a href="mailto:hello@example.com">hello@example.com</a> and we will reply soon.</p>
</section>
<footer>${p.title}</footer>`); } },

  { id: 'portfolio', kind: 'site', title: 'Sam Rivers', names: ['portfolio website', 'personal portfolio', 'portfolio page', 'personal website'], make: (p) => doc(p, `
main { max-width: 920px; margin: 0 auto; padding: 64px 22px; }
h1 { font-size: clamp(38px, 8vw, 72px); line-height: 1.05; }
h2 { margin: 60px 0 18px; }
.role { font-size: 20px; color: ${p.accent}; margin: 12px 0 20px; }
.work { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 18px; }
.work a { padding: 24px; min-height: 160px; background: ${p.card}; border-radius: ${p.radius}px; color: inherit; text-decoration: none; }
.work a:hover { outline: 2px solid ${p.accent}; }
.skills { display: flex; flex-wrap: wrap; gap: 8px; }
.skills span { padding: 6px 14px; border: 1px solid ${p.second}; border-radius: 99px; }`, `
<main>
  <h1>${p.title}</h1>
  <p class="role">Designer and developer</p>
  <p>I build clear, fast websites and small tools that people enjoy using.</p>
  <h2>Selected work</h2>
  <div class="work">
    <a href="#work"><h3>City Garden</h3><p>A site that helps neighbours share plots and tools.</p></a>
    <a href="#work"><h3>Tempo</h3><p>A practice timer for musicians.</p></a>
    <a href="#work"><h3>Northline</h3><p>A new look for a regional train map.</p></a>
  </div>
  <h2>Skills</h2>
  <div class="skills"><span>HTML</span><span>CSS</span><span>JavaScript</span><span>Python</span><span>Design</span></div>
  <h2>Contact</h2>
  <p><a href="mailto:hello@example.com" style="color:${p.accent}">hello@example.com</a></p>
</main>`) },
];

const SITES = {
  coffee: { head: 'Slow mornings, good coffee', text: 'We roast small batches every week and pour them in a quiet room by the water.', action: 'See the menu', more: 'On the counter', cards: [['Espresso', 'Dark cherry and cocoa, pulled short.'], ['Filter', 'A different single origin each week.'], ['Baked daily', 'Buns and loaves from the oven at seven.']] },
  restaurant: { head: 'Dinner worth lingering over', text: 'A short menu that changes with the season, cooked over an open fire.', action: 'View dishes', more: 'This week', cards: [['To start', 'Charred leeks, hazelnut and egg.'], ['Main', 'Whole fish with lemon and herbs.'], ['Sweet', 'Burnt honey ice cream.']] },
  fitness: { head: 'Get strong at your own pace', text: 'Small classes, patient coaches and a plan that fits the week you really have.', action: 'Find a class', more: 'Classes', cards: [['Strength', 'Learn the main lifts safely.'], ['Mobility', 'Move better in forty minutes.'], ['Conditioning', 'Short, hard and friendly.']] },
  travel: { head: 'Go somewhere quieter', text: 'Small group trips to places that are still easy to love, led by people who live there.', action: 'See trips', more: 'Coming up', cards: [['Coast walk', 'Five days along the cliffs.'], ['Mountain huts', 'Four nights above the clouds.'], ['River towns', 'A slow week by boat and train.']] },
  product: { head: 'Your work, in one calm place', text: 'Plan the week, keep notes beside your tasks and share only what is ready.', action: 'See how it works', more: 'What it does', cards: [['Plan', 'Drag tasks onto the days you have.'], ['Write', 'Notes stay next to the work.'], ['Share', 'Send one page instead of a long thread.']] },
};

export const PALETTES = {
  blue: { bg: '#0f1a2b', card: '#1b2a42', ink: '#eef4ff', accent: '#6db3ff', second: '#ffb86b' },
  green: { bg: '#10201a', card: '#1b3229', ink: '#eefaf3', accent: '#6fe0a4', second: '#ff8f70' },
  purple: { bg: '#1a1429', card: '#2a2140', ink: '#f5f0ff', accent: '#b79bff', second: '#ffd166' },
  red: { bg: '#241314', card: '#3a2021', ink: '#fff1ef', accent: '#ff8276', second: '#ffd08a' },
  orange: { bg: '#231810', card: '#38281b', ink: '#fff5ea', accent: '#ffa552', second: '#7fd6d0' },
  pink: { bg: '#26131f', card: '#3c2032', ink: '#fff0f8', accent: '#ff8ac2', second: '#8ed8ff' },
  yellow: { bg: '#1f1c10', card: '#33301c', ink: '#fffbe8', accent: '#ffd84d', second: '#ff8a70' },
  dark: { bg: '#141414', card: '#242424', ink: '#f2f2f2', accent: '#7cc4ff', second: '#ff9e7a' },
  light: { bg: '#f6f7f9', card: '#ffffff', ink: '#1c2430', accent: '#1f63c9', second: '#c2471f' },
  neon: { bg: '#0a0a12', card: '#16162a', ink: '#eafff7', accent: '#39ffb0', second: '#ff4fd8' },
};

const TOPICS = { coffee: /coffee|caf[eé]|espresso|bakery|tea shop/i, restaurant: /restaurant|bistro|pizz|diner|menu/i, fitness: /gym|fitness|yoga|workout|training studio/i, travel: /travel|tour|trip|hotel|holiday/i, animals: /animal|pet|zoo/i, food: /food|fruit/i };

/** Read the options a person asked for. Only what they said is changed. */
/** Swap a page's color theme for the one a message names. Null when no color is named or the page has no known theme. */
export function recolor(html, request) {
  const rest = request.replace(/\b(?:called|named|titled|name it|call it)\b.*$/i, ''), color = Object.keys(PALETTES).find((c) => new RegExp(`\\b${c}\\b`, 'i').test(rest));
  if (!color) return null;
  const used = (p) => Object.entries(p).filter(([, v]) => /^#/.test(v) && html.toLowerCase().includes(v.toLowerCase())).length;
  const [from, hits] = Object.values(PALETTES).map((p) => [p, used(p)]).sort((a, b) => b[1] - a[1])[0];
  if (hits < 3) return null;
  const swap = new Map(Object.entries(from).filter(([, v]) => /^#/.test(v)).map(([k, v]) => [v.toLowerCase(), PALETTES[color][k]]));
  return { color, html: html.replace(/#[0-9a-f]{3,8}\b/gi, (v) => swap.get(v.toLowerCase()) ?? v) };
}

export function options(entry, request, base = null) {
  const found = [];
  const name = /(?:called|named|titled|name it|call it|for a (?:shop|company|brand) called)\s+["“']?([\p{L}\p{N}][\p{L}\p{N}&' -]{0,38}?)["”']?(?=\s+(?:with|in|that|and|which|using|for)\b|[.,!?\n]|$)/iu.exec(request);
  if (name) request = request.replace(name[1], ' '); // words inside a name are not instructions
  const color = Object.keys(PALETTES).find((c) => new RegExp(`\\b${c}\\b`, 'i').test(request));
  const p = base ? { ...base, ...(color ? PALETTES[color] : {}) } : { ...PALETTES[color ?? (entry.kind === 'site' ? 'light' : 'blue')], title: entry.title, radius: 12, speed: 'normal' };
  if (color) found.push(`colors: ${color}`);
  if (name) { p.title = name[1].trim().replace(/[<>&]/g, ''); found.push(`name: ${p.title}`); }
  const speed = /\b(faster|fast|quick|hard|harder|difficult)\b/i.test(request) ? 'fast' : /\b(slow|slower|easy|easier|relaxed)\b/i.test(request) ? 'slow' : null;
  if (speed) { p.speed = speed; found.push(`speed: ${speed}`); }
  if (/\b(rounded|pill|round corners)\b/i.test(request)) { p.radius = 26; found.push('corners: round'); }
  if (/\b(square|sharp corners|blocky|retro)\b/i.test(request)) { p.radius = 2; found.push('corners: square'); }
  if (/\b(wrap|through (?:the )?walls?|no walls)\b/i.test(request)) { p.wrap = true; found.push('walls: wrap around'); }
  const grid = /\b(\d{1,2})\s*(?:x|by|×)\s*\d{1,2}\b/i.exec(request);
  if (grid) { p.size = Math.min(30, Math.max(8, +grid[1])); found.push(`grid: ${p.size}`); }
  const minutes = /\b(\d{1,3})[- ]?min/i.exec(request);
  if (minutes) { p.minutes = Math.min(180, Math.max(1, +minutes[1])); found.push(`minutes: ${p.minutes}`); }
  const topic = Object.keys(TOPICS).find((t) => TOPICS[t].test(request));
  if (topic) { p.topic = topic; found.push(`topic: ${topic}`); }
  if (entry.id === 'landing' && !name && !base) p.title = { coffee: 'Harbor Coffee', restaurant: 'Ember Table', fitness: 'Steady Gym', travel: 'Far & Near', }[topic]?.replace('&', 'and') ?? 'Daybook';
  return { p, found };
}
