// Exam for Tide and Tide Pro. Offline by default, so it tests the encyclopedia and the models.
// usage: node evaluate.mjs [tide|tide-pro] [facts|code|all] [depth] [part/parts]
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Brain } from '../engine/brain.mjs';
import { Encyclopedia } from '../engine/encyclopedia.mjs';
import { Network, pro } from '../engine/pro.mjs';
import { tide } from '../engine/tide.mjs';
import { mistakeIn } from '../engine/write.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), data = join(root, 'data');
const [who = 'tide', what = 'facts', depth = 'medium', part = '1/1'] = process.argv.slice(2);

const FACTS = [
  ['What is the largest planet in the solar system?', /jupiter/i], ['What gas do plants absorb from the air?', /carbon dioxide|CO2/i], ['What is the chemical symbol for gold?', /\bAu\b/], ['How many bones are in the adult human body?', /\b206\b/],
  ['What is the speed of light?', /299,?\s?792|300,?000|186,/], ['Who discovered penicillin?', /fleming/i], ['What does DNA stand for?', /deoxyribonucleic/i], ['What is an atom?', /matter|nucleus|proton|electron|element/i],
  ['Why do we have seasons?', /tilt|axis/i], ['What is gravity?', /force|attract|pull/i], ['At what temperature does water boil?', /100|212/], ['What is the hardest natural material?', /diamond/i],
  ['When did World War I start?', /1914/], ['Who was the first president of the United States?', /george washington/i], ['When did the Berlin Wall fall?', /1989/], ['Who was Cleopatra?', /egypt|pharaoh|queen/i],
  ['When did the Roman Empire fall?', /476|1453/], ['Who was Genghis Khan?', /mongol/i], ['What was the Industrial Revolution?', /machine|factor|manufactur|industr/i], ['When was the Declaration of Independence signed?', /1776/],
  ['Who built the pyramids of Giza?', /egypt|khufu|pharaoh/i], ['What was the Black Death?', /plague|disease|epidemic|pandemic/i], ['When did Christopher Columbus reach America?', /1492/], ['Who was Nelson Mandela?', /south africa/i],
  ['What is the capital of Australia?', /canberra/i], ['What is the longest river in Africa?', /nile/i], ['What is the capital of Canada?', /ottawa/i], ['Which ocean is the largest?', /pacific/i],
  ['Where is Mount Kilimanjaro?', /tanzania/i], ['What is the currency of Japan?', /yen/i], ['What language do people speak in Brazil?', /portuguese/i], ['What is the population of Iceland?', /3\d\d,\d{3}|39\d|38\d|37\d|36\d/],
  ['Who wrote Romeo and Juliet?', /shakespeare/i], ['Who painted the Starry Night?', /van gogh/i], ['Who was Marie Curie?', /physic|chemi|radioactiv|radium/i], ['When was Mozart born?', /1756/],
  ['Who founded Microsoft?', /gates|allen/i], ['Where was Leonardo da Vinci born?', /vinci|florence|italy|tuscany/i], ['Who developed the theory of evolution?', /darwin/i], ['When did Martin Luther King Jr. die?', /1968/],
  ['What is the largest animal on Earth?', /blue whale/i], ['What do koalas eat?', /eucalypt/i], ['How do bees make honey?', /nectar/i], ['Where do penguins live?', /antarctic|southern/i],
  ['What is a mammal?', /milk|hair|fur|warm|vertebrate/i], ['How many legs does a spider have?', /eight|\b8\b/i], ['What is a volcano?', /lava|magma|erupt|mountain/i], ['What causes tides?', /moon|gravit/i],
];

// Second exam, written after fixing what the first one exposed and before running it.
const FACTS2 = [
  ['What is the smallest planet in the solar system?', /mercury/i], ['What gas do humans breathe out?', /carbon dioxide/i], ['What is the chemical symbol for iron?', /\bFe\b/], ['How many chambers does the human heart have?', /four|\b4\b/i],
  ['Who developed the theory of relativity?', /einstein/i], ['What is a black hole?', /gravity|escape|light/i], ['What is an electron?', /negative|charge|particle/i], ['What is the center of an atom called?', /nucleus/i],
  ['Why does the moon have phases?', /sun|orbit|light/i], ['What is evolution?', /change|species|generation/i], ['What is the freezing point of water?', /\b0\b|32|273/], ['What do red blood cells carry?', /oxygen/i],
  ['When did World War II end?', /1945/], ['Who was Julius Caesar?', /rom(e|an)/i], ['When was the Magna Carta signed?', /1215/], ['Who was Joan of Arc?', /fr(ance|ench)/i],
  ['When did the Soviet Union collapse?', /1991/], ['Who was Alexander the Great?', /macedon|king/i], ['What was the Renaissance?', /europe|art|rebirth|period/i], ['When did the American Civil War begin?', /1861/],
  ['Who was the first person on the Moon?', /armstrong/i], ['What was the Cold War?', /soviet|united states|tension/i], ['When was the Great Fire of London?', /1666/], ['Who was Mahatma Gandhi?', /india/i],
  ['What is the capital of Turkey?', /ankara/i], ['What is the longest river in South America?', /amazon/i], ['What is the capital of Egypt?', /cairo/i], ['What is the largest desert in the world?', /antarctic|sahara/i],
  ['Where is the Great Barrier Reef?', /australia|queensland/i], ['What is the currency of India?', /rupee/i], ['What language do people speak in Austria?', /german/i], ['What is the population of Norway?', /5[.,]\d/],
  ['Who wrote Pride and Prejudice?', /austen/i], ['Who painted The Last Supper?', /leonardo|da vinci/i], ['Who was Isaac Newton?', /gravity|physic|math/i], ['When was Beethoven born?', /1770/],
  ['Who founded Apple?', /jobs|wozniak/i], ['Where was Napoleon born?', /corsica|ajaccio/i], ['Who invented the light bulb?', /edison|swan/i], ['When did Queen Victoria die?', /1901/],
  ['What is the fastest land animal?', /cheetah/i], ['What do caterpillars turn into?', /butterfl|moth/i], ['How do fish breathe?', /gill/i], ['Where do kangaroos live?', /australia/i],
  ['What is a reptile?', /cold|scale|snake|lizard|egg/i], ['How many legs does an insect have?', /six|\b6\b/i], ['What is a glacier?', /ice/i], ['What causes thunder?', /lightning|heat|air/i],
];

// Apps must come out complete, parse, and show what was asked for. Python must pass real tests.
const APPS = [
  ['make a green snake game called Garden Run', /Garden Run/], ['build a purple pomodoro timer with 15 minutes', /15 \* 60|15\*60|900/], ['create a landing page for a coffee shop called Bean There', /Bean There/],
  ['make a tic tac toe game in red', /X/], ['build a to-do list app called Morning List', /Morning List/], ['make a memory game with animals', /🐶|🐱|animal/i],
  ['make a page with a button that changes the background color', /addEventListener|onclick/i], ['create a dice roller app', /Math\.random/],
];
// None of these functions is in the lessons.
const PYTHON = [
  ["Write a Python function called dash_between that puts a dash between the characters of a string.", "assert dash_between('abc') == 'a-b-c' and dash_between('x') == 'x'"],
  ["Write a Python function called swap_ends that returns a list with its first and last items swapped.", "assert swap_ends([1, 2, 3]) == [3, 2, 1] and swap_ends([1, 2, 3, 4]) == [4, 2, 3, 1]"],
  ["Write a Python function called gap_size that returns the difference between the biggest and smallest number in a list.", "assert gap_size([3, 10, 4]) == 7 and gap_size([5]) == 0"],
  ["Write a Python function called minutes_to_clock that turns a number of minutes into text like 2:05.", "assert minutes_to_clock(125) == '2:05' and minutes_to_clock(60) == '1:00'"],
  ["Write a Python function called sum_of_evens that adds up only the even numbers in a list.", "assert sum_of_evens([1, 2, 3, 4]) == 6 and sum_of_evens([]) == 0"],
  ["Write a Python function called every_other that returns every second character of a string, starting with the first.", "assert every_other('abcdef') == 'ace'"],
  ["Write a Python function called price_with_tip that adds a tip percentage to a price and rounds to 2 decimals.", "assert price_with_tip(50, 10) == 55 and price_with_tip(19.99, 15) == 22.99"],
  ["Write a Python function called count_word that counts how many times a word appears in a text, ignoring case.", "assert count_word('Red fish, red boat', 'red') == 2"],
];

const encyclopedia = new Encyclopedia(join(data, 'encyclopedia')), brain = new Brain(JSON.parse(readFileSync(join(data, 'tide.json'), 'utf8')));
const network = who === 'tide-pro' || what === 'code' ? new Network({ server: join(root, 'runtime', 'llama-server.exe'), model: process.env.TIDE_MODEL ?? join(data, 'tide-pro.gguf'), threads: Number(process.env.TIDE_THREADS ?? 6) }) : null;
async function ask(content) {
  const common = { messages: [{ role: 'user', content }], depth, encyclopedia, brain, network };
  let text = '', think = '';
  const started = performance.now();
  for await (const ev of who === 'tide-pro' ? pro(common) : tide(common)) { if (ev.type === 'text') text += ev.delta; if (ev.type === 'reason') think += ev.delta; if (ev.type === 'reset') text = ''; }
  return { text, think, ms: performance.now() - started };
}
const [n, of] = part.split('/').map(Number), mine = (list) => list.filter((_, i) => i % of === n - 1);
const report = (name, ok, total, times) => console.log(`${who} ${name}: ${ok}/${total} right, ${(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length) / 1000).toFixed(1)} s each`);

if (what !== 'code') {
  let ok = 0;
  const times = [], list = mine(what === 'facts2' ? FACTS2 : FACTS);
  for (const [q, right] of list) {
    const { text, ms } = await ask(q), good = right.test(text);
    times.push(ms);
    if (good) ok++; else console.log(`  missed: ${q}\n     ${text.replace(/\s+/g, ' ').slice(0, 170)}`);
  }
  report('facts', ok, list.length, times);
}
if (!what.startsWith('facts')) {
  let ok = 0;
  const times = [], apps = mine(APPS), tests = mine(PYTHON);
  for (const [q, needs] of apps) {
    const { text, ms } = await ask(q), wrong = await mistakeIn(text, q), good = /```html/.test(text) && !wrong && needs.test(text);
    times.push(ms);
    if (good) ok++; else console.log(`  missed: ${q}\n     ${/```html/.test(text) ? wrong ?? 'the page works but ignores part of the request' : text.replace(/\s+/g, ' ').slice(0, 170)}`);
  }
  for (const [q, test] of tests) {
    const { text, ms } = await ask(q), code = /```(?:python|py)?\n([\s\S]*?)```/.exec(text)?.[1] ?? '';
    times.push(ms);
    const run = spawnSync('py', ['-3.12', '-I', '-c', `${code}\n${test}`], { timeout: 8000, encoding: 'utf8' });
    if (code && run.status === 0) ok++; else console.log(`  missed: ${q}\n     ${(run.stderr || text).trim().split('\n').at(-1)?.slice(0, 170)}`);
  }
  report('code', ok, apps.length + tests.length, times);
}
network?.stop();
process.exit(0);
