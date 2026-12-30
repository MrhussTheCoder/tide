// Games from a description. The request is read for who plays, what they do and what is in the way. Each answer picks
// the parts (movement, world, goals, rules, extras) and the parts are written as one script made for this game.
import { CLASSICS, CLASSIC_WORDS } from './maker-classics.mjs';
import { ground, GROUNDS, SCENES } from './maker-look.mjs';

const ICONS = Object.entries({ '🚀': 'rocket spaceship ship starship', '🛸': 'ufo saucer', '👾': 'alien invader', '☄️': 'meteor comet', '🪨': 'rock asteroid stone boulder', '⭐': 'star', '🌙': 'moon', '🛰️': 'satellite', '👨‍🚀': 'astronaut', '🐟': 'fish', '🐠': 'goldfish', '🦈': 'shark', '🐙': 'octopus kraken squid', '🦀': 'crab', '🪼': 'jellyfish', '🐳': 'whale', '🐬': 'dolphin', '🐢': 'turtle tortoise', '🤿': 'diver diving ocean', '🚤': 'boat speedboat', '⛵': 'sailboat', '🏴‍☠️': 'pirate', '⚓': 'anchor', '🐧': 'penguin', '⛄': 'snowman', '❄️': 'snowflake snow ice', '⛷️': 'skier ski skiing', '🎅': 'santa christmas xmas', '🎁': 'present gift', '🦌': 'deer reindeer', '🐝': 'bee wasp hornet', '🧑‍🌾': 'beekeeper farmer gardener farm garden gardening', '🍯': 'honey jar', '🌻': 'sunflower', '🌸': 'flower blossom petal', '🐻': 'bear', '🦊': 'fox', '🐰': 'rabbit bunny hare', '🥕': 'carrot', '🐿️': 'squirrel', '🌰': 'acorn nut chestnut', '🐵': 'monkey ape', '🍌': 'banana', '🐸': 'frog toad', '🪰': 'fly', '🐍': 'snake', '🐛': 'caterpillar worm bug', '🐞': 'ladybug ladybird beetle', '🕷️': 'spider', '🦋': 'butterfly', '🐱': 'cat kitten', '🐶': 'dog puppy', '🦴': 'bone', '🐭': 'mouse rat', '🧀': 'cheese', '🐔': 'chicken hen', '🥚': 'egg', '🐷': 'pig', '🐮': 'cow bull', '🐑': 'sheep lamb', '🐺': 'wolf', '🦁': 'lion', '🐯': 'tiger', '🐘': 'elephant', '🦒': 'giraffe', '🐼': 'panda', '🦖': 'dinosaur dino trex', '🐦': 'bird', '🦉': 'owl', '🦆': 'duck', '🦅': 'eagle hawk', '🦇': 'bat', '🐉': 'dragon', '🦄': 'unicorn', '👻': 'ghost', '🧟': 'zombie', '🧛': 'vampire', '🧙': 'wizard witch mage', '💀': 'skeleton skull', '👹': 'monster demon ogre troll goblin', '🎃': 'pumpkin halloween', '🦸': 'superhero hero', '🥷': 'ninja', '🤖': 'robot android', '👮': 'police cop guard policeman', '🦹': 'thief villain robber', '🤠': 'cowboy', '🤴': 'prince king knight', '👸': 'princess queen', '🧑‍🍳': 'chef cook baker', '🧑': 'person player boy girl man woman kid runner', '🚗': 'car', '🏎️': 'racer racecar', '🚕': 'taxi cab', '🚚': 'truck lorry', '🚌': 'bus', '🚲': 'bike bicycle cyclist', '🏍️': 'motorbike motorcycle', '🚁': 'helicopter', '✈️': 'plane airplane jet aeroplane', '🏂': 'snowboard snowboarder', '🏖️': 'beach summer', '🐇': 'easter', '🏕️': 'camp camping', '🛒': 'shopping supermarket cart', '🚂': 'train railway', '🧭': 'explorer treasure exploring', '🎒': 'school', '🏄': 'surfing surfer', '🛹': 'skateboard skateboarding skater', '🚴': 'cycling cyclist bike', '🎣': 'fishing fisherman angler', '🎈': 'balloon', '🍎': 'apple', '🍊': 'orange', '🍓': 'strawberry berry', '🍇': 'grape', '🍉': 'watermelon melon', '🍒': 'cherry', '🍋': 'lemon', '🍍': 'pineapple', '🍄': 'mushroom', '🌶️': 'pepper chili', '🥦': 'broccoli vegetable', '🍕': 'pizza', '🍔': 'burger hamburger', '🍟': 'fries chips', '🌮': 'taco', '🍣': 'sushi', '🍩': 'donut doughnut', '🍪': 'cookie biscuit', '🧁': 'cupcake muffin', '🍰': 'cake', '🍬': 'candy sweet', '🍫': 'chocolate', '🍦': 'icecream', '☕': 'coffee', '🪙': 'coin money gold penny', '💎': 'gem diamond jewel crystal ruby', '💰': 'treasure loot', '🔑': 'key', '❤️': 'heart love', '💣': 'bomb mine', '🧨': 'dynamite firecracker', '🔥': 'fire flame fireball', '🌋': 'volcano lava', '⚡': 'lightning thunder bolt', '🌧️': 'raindrop rain', '☁️': 'cloud', '🌵': 'cactus', '🌲': 'tree', '🍂': 'leaf', '🗑️': 'bin trash rubbish garbage', '🥫': 'tin can', '♻️': 'recycling', '📦': 'box crate parcel package', '⚽': 'football soccer', '🏀': 'basketball', '🎾': 'tennis', '🎵': 'note music', '📚': 'book', '✏️': 'pencil', '🪚': 'saw blade', '🗡️': 'sword spike', '🧲': 'magnet', '🐪': 'camel', '🦂': 'scorpion', '🐊': 'crocodile alligator', '🎯': 'target', '🧺': 'basket', '🛡️': 'shield', '🌍': 'planet earth', '🦑': 'monsterfish', '🧊': 'iceberg icecube', '🚢': 'submarine vessel ferry', '🐨': 'koala', '🦘': 'kangaroo', '🦔': 'hedgehog', '🦥': 'sloth', '🦩': 'flamingo', '🦜': 'parrot', '🦚': 'peacock', '🐌': 'snail', '🐜': 'ant', '🦟': 'mosquito', '🍗': 'meat drumstick', '🥨': 'pretzel', '🧇': 'waffle', '🥞': 'pancake', '🍞': 'bread toast', '🥐': 'croissant', '🍿': 'popcorn', '💧': 'droplet drop leak drip', '🌊': 'wave tsunami', '🌪️': 'tornado hurricane', '🕳️': 'hole pit', '🚧': 'barrier roadblock cone obstacle', '🧱': 'brick wall', '🪵': 'log', '🏹': 'arrow archer', '👑': 'crown', '📜': 'scroll', '🧪': 'potion', '🔋': 'battery', '⚙️': 'gear cog', '💌': 'letter mail', '🐎': 'horse pony', '🦓': 'zebra', '🦛': 'hippo', '🦏': 'rhino', '🐂': 'ox', '🐐': 'goat', '🦙': 'llama alpaca', '🧜': 'mermaid', '🧚': 'fairy', '🧝': 'elf', '🦡': 'badger', '🚜': 'tractor', '🦫': 'beaver', '🦦': 'otter', '🦨': 'skunk', '🦝': 'raccoon', '🦭': 'seal walrus', '🦞': 'lobster', '🦐': 'shrimp prawn', '🐡': 'pufferfish', '🐚': 'shell seashell pearl', '🐺‍': 'werewolf', '🦎': 'lizard gecko chameleon', '🦃': 'turkey', '🐓': 'rooster', '🐣': 'chick', '🦢': 'swan', '🦤': 'dodo', '🪲': 'beetle', '🦗': 'cricket grasshopper', '🌹': 'rose', '🌷': 'tulip', '🍁': 'maple', '🎄': 'christmastree', '🍐': 'pear', '🍑': 'peach', '🥝': 'kiwi', '🍅': 'tomato', '🥔': 'potato', '🌽': 'corn', '🧅': 'onion', '🥚‍': 'eggs', '🥪': 'sandwich', '🍝': 'pasta spaghetti', '🍜': 'noodle ramen', '🥧': 'pie', '🍭': 'lollipop', '🧃': 'juice', '🥛': 'milk', '🍵': 'tea', '🚑': 'ambulance', '🚓': 'policecar', '🚒': 'firetruck', '🛵': 'scooter', '🛶': 'canoe kayak', '🪂': 'parachute', '🏰': 'castle', '⛺': 'tent', '🌉': 'bridge', '🏠': 'house', '⏰': 'clock alarm', '💡': 'lamp lightbulb', '📱': 'phone', '💻': 'laptop computer', '🎧': 'headphone', '🎸': 'guitar', '🥁': 'drum', '🎺': 'trumpet', '🎻': 'violin', '🎨': 'paint', '🧸': 'teddy toy', '🎲': 'dice', '🧩': 'puzzle', '👟': 'shoe sneaker', '🎩': 'hat', '🕶️': 'sunglasses', '☂️': 'umbrella', '🧹': 'broom janitor cleaner', '🪣': 'bucket', '🔨': 'hammer', '🪓': 'axe', '⛏️': 'pickaxe', '🏆': 'trophy', '🥇': 'medal', '🚩': 'flag', '🧊‍': 'ice', '✉️': 'envelope', '🔮': 'crystalball', '🧞': 'genie', '🗿': 'statue', '🐁': 'rodent', '🫧': 'bubble', '⚾': 'baseball', '🏐': 'volleyball', '🏈': 'rugby', '🎳': 'bowling', '🥊': 'boxer boxing', '🛰': 'probe', '🌞': 'sun', '🪐': 'saturn', '💍': 'ring wedding', '📷': 'camera photographer photography', '☕️': 'cafe', '🥐‍': 'bakery', '💇': 'hairdresser barber salon', '🧘': 'yoga', '🎤': 'singer band', '🎬': 'filmmaker', '🏨': 'hotel', '🦷': 'dentist', '👗': 'fashion dress', '💐': 'florist bouquet', '🍷': 'wine', '🍺': 'beer brewery', '🧶': 'knitting yarn wool', '🕯️': 'candle', '🪑': 'furniture chair', '🔧': 'repair mechanic plumber', '👨‍💻': 'developer programmer', '✍️': 'writer author', '🧑‍🚒': 'firefighter fireman', '🧑‍⚕️': 'doctor nurse', '🧑‍🏫': 'teacher', '🧑‍🎨': 'painter artist', '🕵️': 'detective spy', '👷': 'builder worker', '📮': 'postman mailman' }).flatMap(([icon, names]) => names.split(' ').map((n) => [n, icon.replace(/\u200d$/, '')]));
const ICON = new Map(ICONS), single = (w) => (ICON.has(w) ? w : ICON.has(w.replace(/s$/, '')) ? w.replace(/s$/, '') : ICON.has(w.replace(/es$/, '')) ? w.replace(/es$/, '') : ICON.has(w.replace(/ies$/, 'y')) ? w.replace(/ies$/, 'y') : ICON.has(w.replace(/ves$/, 'f')) ? w.replace(/ves$/, 'f') : null);
const FEW = /^(?:a|an|the|some|my|your|falling|flying|angry|evil|giant|big|small|little|tiny|shiny|golden?|magic|hungry|crazy|cute|fast|scary|red|blue|green|yellow|purple|pink|black|white|orange|as|many|lots|of|moving|incoming|enemy|bad|poor|poison\w*|rotten|exploding|and|or|with|from|to|while|into|on|in|at|all|other|it|them|that|who|which|by|for)$/;
/** The picture for a thing. When the word is new, the encyclopedia says what kind of thing it is. */
export function iconFor(phrase, encyclopedia) {
  const list = phrase.toLowerCase().replace(/ice cream/g, 'icecream').match(/[a-z]+/g) ?? [];
  for (const w of [...list].reverse()) { const s = single(w); if (s) return ICON.get(s); }
  const noun = [...list].reverse().find((w) => !FEW.test(w)), doc = noun && (encyclopedia?.lookup(noun) ?? encyclopedia?.lookup(noun.replace(/s$/, '')));
  if (doc) for (const w of (/\b(?:is|are|was|were)\s+(?:(?:a|an|the|any|one)\s+)?((?:[a-z-]+\s+){0,4}?[a-z-]+)(?=[.,;(]|\s+(?:of|that|which|in|with|from|who|and|or|found|used)\b)/.exec(encyclopedia.text(doc).slice(0, 260).toLowerCase())?.[1] ?? '').split(/\s+/).slice(-1)) { const s = !/^(?:can|note|person|man|star|key|king|fly|fire|water|tin|box|can|orange|player|plane|sweet|bin|love|earth|mine|saw|bolt|train)$/.test(w) && single(w); if (s) return ICON.get(s); }
  return null;
}

const things = (text) => text.split(/\s*(?:,|\band\b|\bor\b|\bplus\b|&)\s*/).map((t) => t.replace(/^(?:(?:a|an|the|some|as many|many|lots of|all|falling|flying|other)\s+)+/i, '').replace(/\b(?:falling|coming|flying|dropping|that|which|from|in|on|with|before|until|to|for|at|around|across|through|as|by|using|without|when|who)\b.*$/i, '').trim()).filter((t) => t && t.split(' ').length < 4);
const VERB = { good: 'collect\\w*|catch\\w*|eat\\w*|grab\\w*|gather\\w*|pick(?:s|ing)? up|get(?:s|ting)?|dig(?:s|ging)?(?: up)?|hunt\\w*(?: for)?|look\\w* for|chas(?:es?|ing)|steal\\w*|find\\w*|rescu\\w+|sav(?:es?|ing)|deliver\\w*|harvest\\w*|(?:fix|water|feed|clean|repair|plant|sweep|wash|pop|open|visit|help|paint)(?:e?s|ing)?', bad: 'dodg\\w+|avoid\\w*|escap\\w+(?: from)?|run(?:s|ning)? (?:away )?from|flee\\w*(?: from)?|surviv(?:es?|ing)|jump(?:s|ing)? over|hop(?:s|ping)? over|evad\\w+|(?:is |being )?chased by|hid\\w+ from|leap\\w* over|but not|except|(?<=(?:sav|rescu|protect|help)\\w* (?:\\w+ ){1,3})from', foe: 'shoot(?!er)\\w*|blast\\w*|destroy\\w*|fight\\w*|defeat\\w*|kill\\w*|zap\\w*|attack\\w*|battl\\w+|slay\\w*|burn(?:s|ing)?|crush\\w*|squash\\w*|hit(?:s|ting)?|smash\\w*|(?:throw|toss|fling|fir)\\w* (?:[a-z]+ ){0,2}at' };

/** Read the request as a game of movement: roles, movement and goals. Null when nothing in it says how it is played. */
// "Fishing" is about fish and "farming" about a farm: the plain word is tried when the longer one has no picture.
const rooted = (w) => [w, w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/(.)\1ing$/, '$1'), w.replace(/s$/, '')].map((x) => iconFor(x)).find(Boolean) ?? null;
const PLAIN = /\b(?:fun|cool|random|simple|cute|small|little|nice|mini|good|great|awesome|new|browser|arcade|video|action|addictive|any|surprise|kids?)\b/;
export function planArcade(message, encyclopedia) {
  const text = message.toLowerCase().replace(/[“”"!?.]/g, ' ').replace(/\s+/g, ' '), roles = { good: [], bad: [], foe: [] }, any = Object.values(VERB).join('|');
  for (const [role, re] of Object.entries(VERB)) for (const m of text.matchAll(new RegExp(`\\b(?:${re})\\s+(.+?)(?=\\s+(?:and|while|but|then|or)\\s+(?:to\\s+|you\\s+|he\\s+|she\\s+|it\\s+|they\\s+|also\\s+)?(?:${any})\\b|\\s+(?:while|but|then)\\b|,\\s*(?:${any})|$)`, 'g'))) roles[role].push(...things(m[1]));
  const verb = new RegExp(`\\b(?:${any}|jump\\w*|flap\\w*|fl(?:y|ies|ying)|rac\\w+|driv\\w+|swim\\w*|climb\\w*|run(?:s|ning)?|explor\\w+|walk\\w*|ski\\w*|surf\\w*)\\b`);
  const who = /\b(?:as|playing|control(?:ling)?|you(?:'re| are)|i(?:'m| am)|play as|be)\s+(?:a|an|the)\s+([a-z -]+?)(?=\s+(?:who|that|and|in|on|with|trying|flying|dodging|collecting|to|must|has|running|jumping|catching|eating)\b|,|$)/.exec(text)?.[1] ?? new RegExp(`\\b(?:where|about|with|has|starring|featuring)\\s+(?:a|an|the)\\s+([a-z -]+?)\\s+(?:who |that |which |has to |must |can |tries to |trying to )?(?=(?:${verb.source.slice(2, -2)})\\b)`).exec(text)?.[1] ?? /\b(?:where|about|with|as|starring)\s+(?:a|an|the)\s+([a-z]+(?: [a-z]+)?)\s+[a-z]{3,}ing\b/.exec(text)?.[1] ?? new RegExp(`\\b(?:a|an|the)\\s+([a-z]+(?: [a-z]+)?)\\s+(?:${verb.source.slice(2, -2)})`).exec(text)?.[1] ?? null;
  const moves = /\b(?:game|platformer|shooter|runner|dodger|racer|racing|arcade|jumper|flyer|adventure)\b/.test(text), kind = /\b(platformer|shooter|runner|racing|flappy|jumper|invaders|asteroids|dodge\w*|racer|shoot ?'?em ?up|tower defen[cs]e|doodle jump)\b/.exec(text)?.[1] ?? '';
  const enemy = moves && /\b(?:zombie|ghost|monster|alien|skeleton|vampire|demon|spider|goblin|ogre|troll|dinosaur|robot)s?\b/.test(text);
  const about = /\b(?:game|adventure) (?:about|on|with|set in|in) (?:a |an |the )?([a-z]+)/.exec(text)?.[1] ?? /\b([a-z]+) (?:game|adventure)\b/.exec(text)?.[1] ?? '', anything = /\bgames?\b/.test(text) && (PLAIN.test(about) || /^(?:a|an|the|me|my|some|one)?$/.test(about)) && text.trim().split(' ').length < 7, themed = moves && (anything || /^[a-z]{3,}$/.test(about) && !/^(?:the|this|that|which|where|you|your|two|multi\w*|single|text|retro|pixel|mobile|phone|web|online|offline|html\w*|javascript|js|python|canvas|logic|strategy|board|card|cards|dice|word|words|puzzle|quiz|trivia|computer|music|dress|bubble|match\w*|math\w*|maths|number|typing|spelling|drawing|guessing|party|drinking|escape|hidden|idle|role|story|fight\w*|boxing|wrestling|hockey|cricket|rugby|volleyball|darts|curling|parking|dating|horror|mystery|detective|physics|sandbox|survival|educational|learning|reading|chance|luck|skill\w*)$/.test(about));
  if (!enemy && !themed && (!moves && !who || !roles.good.length && !roles.bad.length && !roles.foe.length && !kind && !(who && verb.test(text)) && !(iconFor(/\b([a-z]+) game\b/.exec(text)?.[1] ?? '') && !/\b(?:card|board|dice|word|pet|puzzle|football|soccer|basketball|tennis|bowling|bubble|quiz|computer|music|baseball|golf|cooking|dress)\b/.test(text)))) return null;
  if (/\b(?:bowling|golf|pool|billiards|solitaire|poker|dominoes|ludo|monopoly|scrabble|crossword|word search|pinball|tower defen[cs]e|simulator|tycoon|rhythm|jigsaw|reversi|othello|backgammon|mahjong|uno|battleships?|rpg|text adventure|city build\w*|soccer|football|basketball|tennis|baseball)\b/.test(text) && !roles.good.length && !roles.bad.length && !roles.foe.length) return null;
  const named = new RegExp(`\\b([a-z]+) (?:game|${'platformer|shooter|runner|racer'})\\b`).exec(text)?.[1], theme = named && !/^(?:a|an|the|cool|fun|new|simple|nice|video|browser|arcade|small|little|action|great|awesome|platform|racing|best|good|2d|3d|html|computer|mobile|space|adventure|endless|shooting|flying|driving|jumping|running|scary|cute|hard|easy)$/.test(named) ? named : null;
  const played = /\b(?:as|playing|you(?:'re| are)|i(?:'m| am)|be)\s+(?:a|an|the)\s/.test(text) || /\b(?:where|starring)\s+(?:a|an|the)\s/.test(text), foe = /\b(zombie|ghost|monster|alien|skeleton|vampire|demon|spider|goblin|ogre|troll|witch|dinosaur|robot)s?\b/.exec(text)?.[1];
  if (foe && !played && !Object.values(roles).flat().some((n) => n.includes(foe))) roles[/shoot|survival|defen|kill|fight|battle/.test(text) ? 'foe' : 'bad'].push(foe + 's');
  const mate = /\bwith (?:a|an|the)\s+([a-z]+(?: [a-z]+)?)$/.exec(text)?.[1], lead = mate && iconFor(mate, encyclopedia);
  // Only what can be seen as a thing is one. "Avoid dying" names nothing.
  const word = (n) => { const w = n.split(' ').at(-1); return w.length > 2 && !/ing$|ness$|^(?:death|points?|scores?|time|things?|stuff|enem\w+|obstacles?|items?|objects?|game|level|way|you|me|it|them|him|her|walls?|games?|survival|platforms?|highscores?|music|sounds?|controls?|graphics|animations?|effects?|modes?|players?|computers?|friends?|colou?rs?|badges?|menus?|screens?)$/.test(w) && (/s$/.test(w) || encyclopedia?.lookup(w)) ? w.toUpperCase().slice(0, 11) : null; };
  const seen = (list, spare) => { const out = list.map((n) => ({ name: n.replace(/\b(?:my|your|his|her|their)\s+/g, ''), icon: iconFor(n, encyclopedia) ?? word(n) })).filter((x) => x.icon).filter((x, i, a) => a.findIndex((y) => y.icon === x.icon) === i).slice(0, 4); return out.length ? out : spare; };
  const space = /\b(?:space|rocket|asteroid|alien|galaxy|star|invaders|ufo|moon)/.test(text), sea = /\b(?:sea|ocean|fish|submarine|underwater|shark|diver|swim)/.test(text), road = /\b(?:car|rac(?:e|er|ing)|driv|traffic|taxi|motorbike|truck|road)/.test(text);
  const shoots = roles.foe.length > 0 || /shooter|invaders|asteroids|shoot/.test(text), foes = seen(roles.foe, shoots ? seen(roles.bad, space ? [{ name: 'aliens', icon: '👾' }, { name: 'saucers', icon: '🛸' }] : sea ? [{ name: 'sharks', icon: '🦈' }] : [{ name: 'monsters', icon: '👹' }]) : []);
  const goods = seen(roles.good, []), bads = shoots ? seen(roles.bad, []).filter((b) => !foes.some((f) => f.icon === b.icon)) : seen(roles.bad, []);
  const hero = lead ?? (who && !(foe && !played && who.includes(foe)) ? iconFor(who, encyclopedia) ?? (played || roles.good.length + roles.bad.length ? word(who) : null) : null) ?? (theme && ![...goods, ...bads, ...foes].some((x) => x.icon === (iconFor(theme, encyclopedia) ?? rooted(theme))) ? iconFor(theme, encyclopedia) ?? rooted(theme) : null) ?? (anything && !goods.length && !bads.length ? ['🦊', '🐸', '🐱', '🐼', '🦄', '🐝', '🦖', '🐧', '🐙', '🦉', '🐿️', '🐢'][Math.floor(Math.random() * 12)] : null) ?? (/\bcatch/.test(text) ? '🧺' : space ? '🚀' : sea ? '🐠' : road ? '🏎️' : /\bfl(?:y|ies|ying|appy)\b/.test(text) ? '🐦' : /\bninja/.test(text) ? '🥷' : foe ? '🦸' : '🧑');
  const open = !goods.length && !bads.length && !foes.length;
  if (open) { if (road) bads.push({ name: 'traffic', icon: '🚚' }, { name: 'taxis', icon: '🚕' }); else if (space) bads.push({ name: 'rocks', icon: '🪨' }); else if (sea) bads.push({ name: 'sharks', icon: '🦈' }, { name: 'jellyfish', icon: '🪼' }); else if (hero === '🧑‍🍳') bads.push({ name: 'fire', icon: '🔥' }, { name: 'bombs', icon: '💣' }); else bads.push({ name: 'spikes', icon: '🌵' }, { name: 'rocks', icon: '🪨' }); goods.push(road ? { name: 'fuel coins', icon: '🪙' } : space ? { name: 'stars', icon: '⭐' } : hero === '🧑‍🍳' ? { name: 'tomatoes', icon: '🍅' } : { name: 'gems', icon: '💎' }); }
  const move = /platformer|platform game|\bplatforms\b|\bmario\b/.test(text) ? 'platform' : /flap/.test(text) ? 'flap' : /\bdoodle|jumper|climb/.test(text) ? 'climb' : /jump\w*|\bhop|\brunner|endless run|\bleap/.test(text) && !shoots ? 'jump' : road && !shoots ? 'lane' : shoots ? (/top.?down|zombie|surviv|arena|surround|all sides|defend|protect|tower|wave/.test(text) ? 'aim' : /side.?scroll|\bplane|\bjet|submarine|helicopter/.test(text) || /[🐉🦅🦇🦉🐦🚁✈🦄]/u.test(hero) ? 'wing' : /[🤴🥷🤠🦸👸🧑🐻🐺🦁]/u.test(hero) && !space ? 'aim' : 'ship') : /\bcatch|fall|drop|rain/.test(text) ? 'side' : /\bfl(?:y|ies|ying)\b|swim|rocket|plane|jet|helicopter|surf|ski/.test(text) ? 'wing' : /\bchase|escap|run(?:s|ning)? (?:away )?from|maze|ghost|collect|eat|explor|steal|dig|hunt/.test(text) || roles.good.length ? 'free' : 'side';
  const secs = /\b(\d+)[ -]?(?:s|secs?|seconds?)\b/.exec(text), lives = /\b(\d+|one|two|three|four|five) lives?\b/.exec(text)?.[1];
  for (const list of [goods, bads, foes]) for (let i = list.length - 1; i >= 0; i--) if (list[i].icon === hero && list.length > 1) list.splice(i, 1);
  return { kind: 'arcade', theme: open && themed && !anything && !who ? about : null, open: open && !road && !space, move, hero, who: who ?? theme, goods, bads, foes, shoots, chase: /\bchas|zombie|ghost|hunt|follow/.test(text), miss: /\bcatch/.test(text) && !bads.length && !shoots, clock: secs ? Number(secs[1]) : /\bagainst the clock|time limit|before time|timed\b/.test(text) ? 60 : 0, lives: lives ? { one: 1, two: 2, three: 3, four: 4, five: 5 }[lives] ?? Math.min(9, Number(lives)) : 3, boss: shoots, hard: /\b(?:easy|easier|slower|kids?|child\w*|toddlers?|less hard)\b/.test(text) ? 0.75 : /\b(?:hard|harder|difficult|insane|faster|tougher)\b/.test(text) ? 1.35 : 1 };
}

const GRID = [...CLASSIC_WORDS, ['snake', /\bsnake\b(?!.*\b(?:dodg|avoid|shoot|jump))/], ['merge', /\b2048\b|\bmerg\w+ (?:numbers|tiles|game)|tile.?merg/], ['blocks', /\btetris\b|falling blocks|block.?(?:stack|puzzle|drop)/], ['line4', /connect.?(?:four|4)|four in a row|4 in a row/], ['line3', /tic.?tac.?toe|noughts and crosses|\bxo\b|three in a row|gomoku|five in a row/], ['pairs', /memory (?:game|match|card)|matching (?:game|pairs|cards?)|find (?:the )?pairs|\bpairs game|memory$/], ['mines', /minesweeper|mine ?field/], ['pong', /\bpong\b|ping.?pong|air hockey|table tennis/], ['bricks', /breakout|brick.?break|arkanoid|\bbricks\b/], ['whack', /whack|tap the|pop (?:the )?\w+|mole/], ['clicker', /\bclicker\b|idle game|incremental|tycoon/], ['simon', /\bsimon\b|repeat the (?:pattern|sequence|colou?rs)|pattern memory/], ['maze', /\bmaze\b|labyrinth/], ['stack', /stack\w* (?:game|tower|blocks)|tower (?:stack|build)/]];
export function planGame(message, encyclopedia) {
  if (/\b(?:chess|checkers|game|board ?game)\s+(?:clock|timer|scoresheet|score ?keeper|notes?|tracker|collection|rules)\b/i.test(message)) return null; // A clock for chess is not chess.
  const text = message.toLowerCase(), grid = GRID.find(([, re]) => re.test(text))?.[0];
  if (grid) { const theme = THEMES.find(([re]) => re.test(text)), extra = things((/\b(?:with|about|of|using)\s+(.+)$/.exec(text)?.[1] ?? '').replace(/[.!?]/g, '')).filter((n) => !/\b(?:players?|friends?|computer|people|person|animals|sounds?|music|score)\b/.test(n)).map((n) => ({ name: n, icon: iconFor(n, encyclopedia) })).filter((x) => x.icon), before = text.replace(/\b(?:snake|memory|whack|clicker|maze|tower|stack\w*)\b.*$/, '').split(/\W+/).filter((w) => w.length > 2 && !FEW.test(w)).filter((w) => !/^(?:make|build|create|two|players?|game|computer|person|with)$/.test(w)).map((w) => iconFor(w)).find(Boolean); return { kind: grid, words: theme ? theme[1].split(' ').filter((w) => ICON.has(w)).map((w) => [w.toUpperCase(), ICON.get(w)]) : [...ICON].filter(([w]) => w.length > 3 && w.length < 10 && !/^(?:cop|boy|girl|man|woman|kid|golden|policecar|firetruck|christmastree|crystalball|icecream|icecube|goldfish|gold)$/.test(w)).map(([w, i]) => [w.toUpperCase(), i]), icons: [...new Set([...(grid === 'pairs' && theme ? theme[1].split(' ').map((w) => ICON.get(w)).filter(Boolean) : []), ...extra.map((x) => x.icon), ...(before ? [before] : []), ...(grid === 'clicker' || grid === 'whack' ? [(iconFor(text, encyclopedia))] : [])])].filter(Boolean), two: /\b(?:two|2)[ -]?players?\b|with a friend|multiplayer/.test(text), text }; }
  return planArcade(message, encyclopedia);
}

const THEMES = [[/\b(?:sea|ocean|underwater|fish)\b/, 'fish shark octopus crab whale dolphin turtle jellyfish shrimp lobster shell pufferfish seal squid'], [/\bfood|kitchen|snacks?\b/, 'pizza burger taco sushi donut cookie cake pancake popcorn pretzel bread pasta'], [/\bfruits?\b/, 'apple orange strawberry grape watermelon cherry lemon pineapple banana pear peach kiwi'], [/\bvegetables?\b/, 'carrot broccoli tomato potato corn onion pepper mushroom pumpkin'], [/\bspace\b/, 'rocket star moon ufo alien comet astronaut satellite sun saturn planet'], [/\bfarm\b/, 'cow pig sheep horse chicken goat duck rooster tractor turkey carrot corn'], [/\b(?:vehicles?|cars?|transport)\b/, 'car taxi bus truck train plane boat bicycle motorbike helicopter tractor ambulance scooter'], [/\bsports?\b/, 'football basketball tennis baseball volleyball rugby trophy medal bicycle surfer skateboard'], [/\b(?:halloween|spooky|scary|monsters?)\b/, 'ghost zombie vampire witch skeleton monster pumpkin spider bat broom'], [/\bmusic|instruments?\b/, 'guitar drum trumpet violin note headphone'], [/\b(?:insects?|bugs?)\b/, 'bee spider butterfly ladybug ant mosquito fly cricket snail worm'], [/\bflowers?|garden\b/, 'sunflower rose tulip blossom tree bee butterfly snail cactus leaf'], [/\b(?:animals?|zoo|pets?|jungle)\b/, 'lion tiger elephant giraffe panda monkey fox bear rabbit koala kangaroo zebra hippo penguin']];
const q = JSON.stringify;
/** What every canvas game shares: input, sound, sparks, score and the start and end screens. */
const kit = (p, l) => `const $ = (id) => document.getElementById(id);
const canvas = $('game'), c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
const ACCENT = '${l.accent}', SECOND = '${l.second}', BACK = '${l.bg}', DEEP = '${l.deep}', INK = '${l.ink}', BAD = '${l.bad}', GOOD = '${l.good}';
const SAVE = ${q(`${p.slug}-best`)};
const keys = {}, pointer = { x: W / 2, y: H / 2, down: false, used: false };
let mode = 'ready', score = 0, lives = ${p.lives ?? 3}, level = 1, time = 0, last = 0, shake = 0, quiet = false;
let best = Number(localStorage.getItem(SAVE) || 0), sparks = [], words = [];

// Sound is made on the spot, so there is nothing to download.
let audio;
function tone(from, to, length, type = 'sine', volume = 0.13) {
  if (quiet) return;
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + length);
}

const random = (a, b) => a + Math.random() * (b - a), choose = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d;
function burst(x, y, tint, n = 14) { for (let i = 0; i < n; i++) sparks.push({ x, y, vx: random(-190, 190), vy: random(-190, 190), life: 1, size: random(2, 6), tint }); }
function say(text, x, y, tint = INK) { words.push({ text, x, y, tint, life: 1 }); }
function sprite(icon, x, y, size, turn = 0, flip = 1) {
  c.save(); c.translate(x, y);
  if (/^[A-Z]{3}/.test(icon)) { c.font = '800 13px system-ui'; const w = c.measureText(icon).width + 18; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-w / 2, -14, w, 28, 14); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, 0, 1); return c.restore(); }
  c.rotate(turn); c.scale(flip, 1);
  c.font = size + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = '#000a'; c.shadowBlur = 12; c.shadowOffsetY = 5; c.fillText(icon, 0, 0); c.restore();
}
function effects(dt) {
  for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt; s.life -= dt * 1.7; c.globalAlpha = Math.max(0, s.life); c.fillStyle = s.tint; c.fillRect(s.x, s.y, s.size, s.size); }
  for (const w of words) { w.y -= 46 * dt; w.life -= dt * 1.1; c.globalAlpha = Math.max(0, w.life); c.fillStyle = w.tint; c.strokeStyle = '#000a'; c.lineWidth = 4; c.font = '800 20px system-ui, sans-serif'; c.textAlign = 'center'; c.strokeText(w.text, w.x, w.y); c.fillText(w.text, w.x, w.y); }
  c.globalAlpha = 1; sparks = sparks.filter((s) => s.life > 0); words = words.filter((w) => w.life > 0);
}`;

const shell = (p) => `
function hud() {
  $('score').textContent = Math.floor(score); $('best').textContent = Math.floor(best);
  $('third').textContent = ${p.third};
}
let shown = 0;
function screen(title, text, hint) { $('screen').hidden = false; $('say').textContent = title; $('tell').textContent = text; $('hint').textContent = hint; shown = performance.now(); }
function begin() { score = 0; lives = ${p.lives ?? 3}; level = 1; time = 0; sparks = []; words = []; setup(); mode = 'play'; $('screen').hidden = true; tone(330, 660, 0.18, 'triangle'); hud(); }
function finish(won = false) {
  if (mode !== 'play') return;
  mode = 'over'; const record = score > best; if (record) { best = Math.floor(score); localStorage.setItem(SAVE, best); }
  won ? tone(520, 1040, 0.5, 'triangle') : tone(300, 70, 0.6, 'sawtooth'); shake = won ? 0 : 14;
  screen(won ? 'You won!' : 'Game over', (record ? 'New best: ' : 'You scored ') + Math.floor(score) + '.', 'Tap or press any key to play again'); hud();
}
function pause() { if (mode === 'play') { mode = 'paused'; screen('Paused', 'Take your time.', 'Tap or press any key to carry on'); } else if (mode === 'paused') { mode = 'play'; $('screen').hidden = true; } }
// There is no start button. The first key or touch begins. A key still held from the last game does not.
function press() { if (mode === 'ready' || mode === 'over' && performance.now() - shown > 700) begin(); else if (mode === 'paused') pause(); }

$('screen').addEventListener('pointerdown', (e) => { e.preventDefault(); window.focus(); point(e); press(); });
$('pause').onclick = pause;
$('mute').onclick = () => { quiet = !quiet; $('mute').textContent = quiet ? '🔇' : '🔊'; };
addEventListener('keydown', (e) => {
  if (/^(Arrow|\\s)/.test(e.key)) e.preventDefault();
  if (e.key === 'p' || e.key === 'Escape') return pause();
  if (mode !== 'play' && !e.repeat && !/^(Tab|Shift|Control|Alt|Meta|F\\d+)$/.test(e.key)) press();
  if (!keys[e.key] && mode === 'play') act(e.key); keys[e.key] = true;
});
addEventListener('keyup', (e) => { keys[e.key] = false; });
function point(e) { const r = canvas.getBoundingClientRect(); pointer.x = (e.clientX - r.left) * W / r.width; pointer.y = (e.clientY - r.top) * H / r.height; pointer.used = true; }
canvas.addEventListener('pointermove', point);
canvas.addEventListener('pointerdown', (e) => { point(e); pointer.down = true; if (mode === 'play') act('tap'); });
addEventListener('pointerup', () => { pointer.down = false; });
for (const b of document.querySelectorAll('[data-key]')) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); pointer.used = false; if (mode !== 'play') press(); keys[b.dataset.key] = true; if (mode === 'play') act(b.dataset.key); });
  for (const end of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(end, () => { keys[b.dataset.key] = false; });
}

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now;
  c.save(); if (shake > 0) { c.translate(random(-shake, shake), random(-shake, shake)); shake = Math.max(0, shake - dt * 40); }
  if (mode === 'play') { time += dt; step(dt); }
  draw(dt); effects(dt); c.restore();
  requestAnimationFrame(frame);
}
setup(); hud(); requestAnimationFrame(frame);`;

const list = (items) => `[${items.map((x) => q(x.icon)).join(', ')}]`;
/** The parts of a game of movement, chosen by the plan and written for its own things. */
function arcade(p) {
  const side = ['side', 'ship'].includes(p.move), across = ['wing', 'flap', 'jump', 'platform'].includes(p.move), arena = ['free', 'aim'].includes(p.move), left = "keys.ArrowLeft || keys.a", right = "keys.ArrowRight || keys.d", up = "keys.ArrowUp || keys.w", down = "keys.ArrowDown || keys.s", walk = `(${right} ? 1 : 0) - (${left} ? 1 : 0)`, rise = `(${down} ? 1 : 0) - (${up} ? 1 : 0)`;
  const start = { side: 'W / 2, y: H - 52', ship: 'W / 2, y: H - 56', lane: 'W / 2, y: H - 80', free: 'W / 2, y: H / 2', aim: 'W / 2, y: H / 2', wing: '110, y: H / 2', flap: '150, y: H / 2', jump: '120, y: GROUND', platform: '90, y: 120', climb: 'W / 2, y: H - 120' }[p.move];
  const hurtful = [...p.bads, ...(p.shoots ? [] : p.foes)], sections = [];
  sections.push(['Things in the game', `const HERO = ${q(p.hero)}, GOOD_THINGS = ${list(p.goods)}, BAD_THINGS = ${list(hurtful)}${p.shoots ? `, FOES = ${list(p.foes)}` : ''}, HELP = ['❤️', '🛡️', '⏳'];
${['jump'].includes(p.move) ? 'const GROUND = H - 74;\n' : ''}${p.move === 'lane' ? 'const LANES = 4, lane = (n) => W * 0.16 + (n + 0.5) * W * 0.68 / LANES;\n' : ''}let me, things, shots, next, streak, safe, shield, slow, goal${p.boss ? ', boss' : ''}${p.move === 'flap' ? ', gates' : ''}${/platform|climb/.test(p.move) ? ', ledges, camera' : ''};
function setup() {
  me = { x: ${start}, vx: 0, vy: 0, turn: 0, face: 1, jumps: 0${p.move === 'lane' ? ', lane: 1' : ''}${p.shoots ? ', wait: 0' : ''} };
  things = []; shots = []; next = 0.6; streak = 0; safe = 1.5; shield = 0; slow = 0; goal = 100;${p.boss ? ' boss = null;' : ''}${p.move === 'flap' ? ' gates = [];' : ''}${p.move === 'platform' ? `
  ledges = [{ x: 0, y: H - 60, w: 420 }]; camera = 0; for (let i = 0; i < 6; i++) grow();` : p.move === 'climb' ? `
  ledges = Array.from({ length: 9 }, (_, i) => ({ x: i ? random(50, W - 130) : W / 2 - 50, y: H - 60 - i * 62, w: 92, slide: 0 })); camera = 0;` : ''}
}`]);

  const act = { flap: `if (/tap| |ArrowUp|w/.test(key)) { me.vy = -330; tone(420, 700, 0.09, 'triangle'); }`, jump: `if (/tap| |ArrowUp|w/.test(key) && me.jumps < 2) { me.vy = me.jumps ? -470 : -620; me.jumps++; tone(300, 620, 0.12, 'square', 0.07); burst(me.x, me.y + 22, '#ffffff', 5); }`, platform: `if (/ |ArrowUp|w|tap/.test(key) && me.jumps < 2) { me.vy = -560; me.jumps++; tone(300, 620, 0.12, 'square', 0.07); }`, lane: `if (/ArrowLeft|a$/.test(key) && key !== 'tap' || key === 'tap' && pointer.x < me.x) me.lane = Math.max(0, me.lane - 1); else if (/ArrowRight|d/.test(key) || key === 'tap') me.lane = Math.min(LANES - 1, me.lane + 1);` }[p.move];
  const move = {
    side: `const way = ${walk}; if (way) pointer.used = false;
  me.vx = pointer.used ? (pointer.x - me.x) * 9 : me.vx + (way * 520 - me.vx) * dt * 11;
  me.x = clamp(me.x + me.vx * dt, 30, W - 30); me.turn = clamp(me.vx / 2400, -0.25, 0.25);`,
    free: `const ax = ${walk}, ay = ${rise}; if (ax || ay) pointer.used = false;
  const far = Math.hypot(pointer.x - me.x, pointer.y - me.y), size = Math.hypot(ax, ay) || 1, fast = 290;
  const tx = pointer.used && far > 14 ? (pointer.x - me.x) / far * fast : ax / size * fast, ty = pointer.used && far > 14 ? (pointer.y - me.y) / far * fast : ay / size * fast;
  me.vx += (tx - me.vx) * dt * 9; me.vy += (ty - me.vy) * dt * 9;
  me.x = clamp(me.x + me.vx * dt, 26, W - 26); me.y = clamp(me.y + me.vy * dt, 26, H - 26); if (Math.abs(me.vx) > 30) me.face = me.vx > 0 ? 1 : -1;`,
    wing: `const ay = ${rise}, ax = ${walk}; if (ax || ay) pointer.used = false;
  me.vy += ((pointer.used ? clamp((pointer.y - me.y) * 7, -380, 380) : ay * 340) - me.vy) * dt * 10; me.vx += ((pointer.used ? clamp((pointer.x - me.x) * 5, -300, 300) : ax * 280) - me.vx) * dt * 8;
  me.y = clamp(me.y + me.vy * dt, 28, H - 28); me.x = clamp(me.x + me.vx * dt, 40, W * 0.6); me.turn = clamp(me.vy / 1500, -0.3, 0.3);`,
    flap: `me.vy += 960 * dt; me.y += me.vy * dt; me.turn = clamp(me.vy / 900, -0.5, 0.7);
  if (me.y > H - 20 || me.y < 0) { me.y = clamp(me.y, 10, H - 40); me.vy = -260; hurt(); }`,
    jump: `me.vy += (keys[' '] || keys.ArrowUp || pointer.down ? 1250 : 2100) * dt; me.y += me.vy * dt;
  if (me.y >= GROUND) { me.y = GROUND; me.vy = 0; me.jumps = 0; me.turn = Math.sin(time * 16) * 0.08; } else me.turn = me.vy / 2600;
  score += dt * 6;`,
    lane: `me.x += (lane(me.lane) - me.x) * dt * 13; me.turn = clamp((lane(me.lane) - me.x) / 200, -0.3, 0.3); score += dt * 5;`,
    platform: `const way = ${walk} || (pointer.down ? Math.sign(pointer.x - (me.x - camera)) : 0);
  me.vx += (way * 270 - me.vx) * dt * 10; me.vy = Math.min(760, me.vy + 1450 * dt); const feet = me.y + 22; me.x = Math.max(camera + 20, me.x + me.vx * dt); me.y += me.vy * dt; if (way) me.face = way;
  for (const g of ledges) if (me.vy >= 0 && feet <= g.y + 6 && me.y + 22 >= g.y && me.x > g.x - 10 && me.x < g.x + g.w + 10) { me.y = g.y - 22; me.vy = 0; me.jumps = 0; }
  camera = Math.max(camera, me.x - W * 0.38); if (ledges.at(-1).x < camera + W) grow(); ledges = ledges.filter((g) => g.x + g.w > camera - 60);
  if (me.y > H + 60) { hurt(true); const g = ledges.find((k) => k.x + k.w > camera + 60) ?? ledges[0]; me.x = Math.max(g.x + 40, camera + 60); me.y = g.y - 160; me.vy = 0; }
  score = Math.max(score, Math.floor(camera / 25));`,
    climb: `const way = ${walk}; if (way) pointer.used = false; me.vx += ((pointer.used ? clamp((pointer.x - me.x) * 6, -360, 360) : way * 340) - me.vx) * dt * 9;
  me.x = (me.x + me.vx * dt + W) % W; me.vy += 1050 * dt; const feet = me.y + 22; me.y += me.vy * dt; me.turn = me.vx / 1800;
  for (const g of ledges) { g.x += g.slide * dt; if (g.x < 10 || g.x > W - g.w - 10) g.slide *= -1; if (me.vy > 0 && feet <= g.y + 8 && me.y + 22 >= g.y && me.x > g.x - 12 && me.x < g.x + g.w + 12) { me.vy = -640; tone(340, 620, 0.1, 'square', 0.06); burst(me.x, g.y, ACCENT, 5); } }
  const lift = H * 0.42 - me.y; if (lift > 0) { me.y += lift; camera += lift; score = Math.max(score, Math.floor(camera / 10)); for (const o of [...ledges, ...things]) o.y += lift; }
  for (const g of ledges) if (g.y > H + 20) { g.y -= 9 * 62; g.x = random(20, W - 120); g.w = Math.max(58, 96 - level * 4); g.slide = Math.random() < 0.12 * level ? choose([-70, 70]) : 0; }
  if (me.y > H + 50) { hurt(true); me.y = H - 120; me.vy = -760; }`
  }[{ ship: 'side', aim: 'free' }[p.move] ?? p.move];
  sections.push(['Moving', `function act(key) { ${act ?? (p.shoots ? "if (key === ' ') fire();" : '')} }
function moveHero(dt) {
  ${move}
}${p.move === 'platform' ? `
// The next piece of the level: a gap, a ledge, and something on it.
function grow() {
  const from = ledges.at(-1), w = random(150, 330), g = { x: from.x + from.w + random(70, 120 + level * 8), y: clamp(from.y + random(-90, 90), 190, H - 50), w }; ledges.push(g);
  for (let i = 0; i < 3; i++) if (GOOD_THINGS.length) things.push({ role: 'good', icon: choose(GOOD_THINGS), x: g.x + 40 + i * 44, y: g.y - 40, vx: 0, vy: 0, size: 30, bob: i });
  const foe = [...BAD_THINGS${p.shoots ? ', ...FOES' : ''}]; if (w > 200 && foe.length) things.push({ role: 'bad', icon: choose(foe), x: g.x + w / 2, y: g.y - 20, vx: 55, vy: 0, size: 38, from: g.x + 16, to: g.x + w - 16 });
}` : ''}`]);

  const fallV = '(110 + level * 16) * HARD', sideV = '-(170 + level * 20) * HARD', spot = side ? "x: random(34, W - 34), y: -34" : p.move === 'lane' ? 'x: lane(Math.floor(Math.random() * LANES)), y: -50' : p.move === 'jump' ? "x: W + 40, y: role === 'good' ? GROUND - random(20, 150) : GROUND" : across ? 'x: W + 40, y: random(34, H - 34)' : 'x: random(40, W - 40), y: -30';
  if (p.move !== 'platform') sections.push(['What appears, and when', `const HARD = ${p.hard};
const TUMBLES = /[🪨☄💣🪚🍂❄⚽🏀🎾]/u;
function add(role) {
  const icons = role === 'good' ? GOOD_THINGS : role === 'help' ? HELP : ${p.shoots ? "role === 'foe' ? FOES : " : ''}BAD_THINGS; if (!icons.length) return;
  const it = { role, icon: choose(icons), ${spot}, vx: 0, vy: 0, size: role === 'bad' || role === 'foe' ? random(36, 48) : 34, turn: 0, spin: 0, bob: random(0, 6), hits: 1 };
  it.spin = role === 'bad' && TUMBLES.test(it.icon) ? random(-2, 2) : 0; // Only things that would tumble do.
  ${arena ? `if (role === 'good' || role === 'help') { it.x = random(50, W - 50); it.y = random(50, H - 50); it.life = 7; }
  else { const edge = Math.floor(Math.random() * 4); it.x = [random(0, W), W + 30, random(0, W), -30][edge]; it.y = [-30, random(0, H), H + 30, random(0, H)][edge]; const far = Math.hypot(me.x - it.x, me.y - it.y), v = (70 + level * 11) * HARD; it.vx = (me.x - it.x) / far * v; it.vy = (me.y - it.y) / far * v; it.spin = 0; }` : across ? `it.vx = ${sideV} * random(0.85, 1.2);${p.move === 'jump' ? ' it.spin = 0;' : p.move === 'wing' ? " if (role === 'foe') it.sway = random(20, 90);" : ''}` : `it.vy = ${p.move === 'climb' ? '40' : fallV} * random(0.8, 1.25);${p.move === 'lane' ? ' it.spin = 0;' : ''}${p.move === 'ship' ? " if (role === 'foe') { it.sway = random(10, 70); it.spin = 0; }" : ''}`}
  things.push(it);
}
function spawn(dt) {
  next -= dt; if (next > 0) return;
  const chance = Math.random();
  add(chance < 0.05 ? 'help' : ${p.shoots ? "chance < 0.72 || !GOOD_THINGS.length && !BAD_THINGS.length ? 'foe' : chance < 0.88 && GOOD_THINGS.length ? 'good' : BAD_THINGS.length ? 'bad' : 'foe'" : p.goods.length && hurtful.length ? "chance < 0.5 ? 'good' : 'bad'" : p.goods.length ? "'good'" : "'bad'"});
  next = Math.max(${p.move === 'jump' ? '0.62, random(0.85, 1.5)' : p.miss ? '0.4, random(1.1, 1.6)' : '0.26, random(0.6, 1.05)'} - level * 0.045) / HARD;
}${p.move === 'flap' ? `
function moveGates(dt) {
  if (!gates.length || gates.at(-1).x < W - 250) { const open = Math.max(122, 178 - level * 6), top = random(60, H - open - 60); gates.push({ x: W + 40, top, open, done: false }); if (GOOD_THINGS.length) things.push({ role: 'good', icon: choose(GOOD_THINGS), x: W + 72, y: top + open / 2, vx: -190 - level * 8, vy: 0, size: 32, turn: 0, spin: 0, bob: 0 }); }
  for (const g of gates) { g.x -= (190 + level * 8) * dt; if (Math.abs(me.x - g.x - 32) < 48 && (me.y - 17 < g.top || me.y + 17 > g.top + g.open)) hurt(); if (!g.done && g.x + 64 < me.x) { g.done = true; score += 10; tone(620, 880, 0.09); } }
  gates = gates.filter((g) => g.x > -80);
}` : ''}`]);

  if (p.shoots) sections.push([p.boss ? 'Shooting, and the boss' : 'Shooting', `function fire() {
  if (me.wait > 0 || mode !== 'play') return; me.wait = 0.17; tone(880, 240, 0.09, 'square', 0.05);
  ${p.move === 'aim' ? `const foe = things.filter((t) => t.role === 'foe').sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0], to = pointer.used ? pointer : foe ?? boss ?? { x: me.x + me.face * 50, y: me.y }, turn = Math.atan2(to.y - me.y, to.x - me.x);
  shots.push({ x: me.x, y: me.y, vx: Math.cos(turn) * 640, vy: Math.sin(turn) * 640 });` : p.move === 'wing' || p.move === 'platform' ? `shots.push({ x: me.x + 26, y: me.y, vx: 680, vy: 0 }); if (level > 3) shots.push({ x: me.x + 20, y: me.y, vx: 660, vy: 110 });` : `for (const dx of level > 3 ? [-12, 12] : [0]) shots.push({ x: me.x + dx, y: me.y - 26, vx: 0, vy: -680 });`}
}
function moveShots(dt) {
  me.wait -= dt; if (keys[' '] || pointer.down${p.move === 'aim' ? ' || !pointer.used' : ''}) fire();
  for (const s of shots) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.theirs) { if (near(s, me, 24)) { s.gone = true; hurt(); } continue; }
    for (const t of things) if ((t.role === 'foe' || t.role === 'bad') && !t.gone && near(s, t, t.size * 0.62)) { s.gone = true; t.gone = true; streak++; const won = 10 * Math.min(5, 1 + Math.floor(streak / 5)); score += won; burst(t.x, t.y, ACCENT); say('+' + won, t.x, t.y, ACCENT); tone(240, 60, 0.16, 'sawtooth', 0.08); shake = Math.max(shake, 3); }
    if (boss && near(s, boss, 56)) { s.gone = true; boss.hits--; burst(s.x, s.y, SECOND, 5); if (boss.hits <= 0) { burst(boss.x, boss.y, BAD, 60); score += 150; say('+150', boss.x, boss.y, GOOD); tone(180, 900, 0.5, 'triangle'); shake = 12; boss = null; } }
  }
  shots = shots.filter((s) => !s.gone && s.x > -40 && s.x < W + 40 && s.y > -40 && s.y < H + 40);
}
function moveBoss(dt) {
  if (!boss) return; boss.wait -= dt;
  ${p.move === 'wing' ? 'boss.x += (W - 100 - boss.x) * dt; boss.y = H / 2 + Math.sin(time * 1.2) * (H / 2 - 70);' : 'boss.y += (84 - boss.y) * dt; boss.x = W / 2 + Math.sin(time * 0.9) * (W / 2 - 80);'}
  if (boss.wait < 0) { boss.wait = Math.max(0.5, 1.3 - level * 0.06); const turn = Math.atan2(me.y - boss.y, me.x - boss.x); for (const a of [-0.22, 0, 0.22]) shots.push({ x: boss.x, y: boss.y, vx: Math.cos(turn + a) * 250, vy: Math.sin(turn + a) * 250, theirs: true }); tone(140, 90, 0.2, 'square', 0.06); }
}`]);

  sections.push(['Rules', `function hurt(always) {
  if (safe > 0 && !always) return; streak = 0; safe = 1.4;
  if (shield > 0 && !always) { shield = 0; tone(500, 200, 0.2, 'triangle'); say('Shield gone', me.x, me.y - 30); return; }
  lives--; shake = 11; tone(200, 60, 0.32, 'sawtooth'); burst(${p.move === 'platform' ? 'me.x - camera' : 'me.x'}, me.y, BAD, 22); if (lives <= 0) finish();
}
function touch(t) {
  t.gone = true; const x = ${p.move === 'platform' ? 't.x - camera' : 't.x'};
  if (t.role === 'good') { streak++; const won = 10 * Math.min(5, 1 + Math.floor(streak / 5)); score += won; burst(x, t.y, GOOD, 10); say('+' + won, x, t.y, GOOD); tone(520 + Math.min(streak, 12) * 45, 900 + Math.min(streak, 12) * 45, 0.1, 'triangle'); }
  else if (t.icon === '❤️') { lives = Math.min(9, lives + 1); say('Extra life', x, t.y, GOOD); tone(440, 990, 0.25); }
  else if (t.icon === '🛡️') { shield = 8; say('Shield', x, t.y, SECOND); tone(300, 760, 0.25); }
  else { slow = 5; say('Slow time', x, t.y, SECOND); tone(760, 300, 0.3); }
}
function moveThings(dt) {
  const k = slow > 0 ? 0.45 : 1;
  for (const t of things) {
    ${p.chase && arena ? "if (t.role === 'bad' || t.role === 'foe') { const far = Math.hypot(me.x - t.x, me.y - t.y) || 1, v = (62 + level * 9) * HARD; t.vx += ((me.x - t.x) / far * v - t.vx) * dt * 2; t.vy += ((me.y - t.y) / far * v - t.vy) * dt * 2; }\n    " : ''}t.x += t.vx * dt * k${p.move === 'ship' ? ' + Math.cos(time * 2 + t.bob) * (t.sway || 0) * dt' : ''}; t.y += t.vy * dt * k${p.move === 'wing' ? ' + Math.cos(time * 2 + t.bob) * (t.sway || 0) * dt' : ''}; t.turn = (t.turn || 0) + (t.spin || 0) * dt;${p.move === 'platform' ? '\n    if (t.to && (t.x < t.from || t.x > t.to)) { t.vx *= -1; t.x = clamp(t.x, t.from, t.to); }' : ''}${arena ? '\n    if (t.life && (t.life -= dt) <= 0) t.gone = true;' : ''}
    if (near(t, me, t.size * 0.42 + 17)) { if (t.role === 'bad' || t.role === 'foe') { ${p.move === 'platform' ? "if (me.vy > 60 && me.y < t.y - 8) { me.vy = -420; t.gone = true; score += 20; burst(t.x - camera, t.y, ACCENT); tone(260, 90, 0.14, 'square'); } else hurt();" : 'if (safe <= 0) t.gone = true; hurt();'} } else touch(t); }
    ${side || p.move === 'lane' || p.move === 'climb' ? `if (t.y > H + 40) { t.gone = true; ${p.miss ? "if (t.role === 'good') { streak = 0; hurt(); }" : p.move === 'ship' ? "if (t.role === 'foe') { score = Math.max(0, score - 5); streak = 0; }" : !hurtful.length ? '' : "if (t.role === 'bad') score += 2;"} }` : p.move === 'platform' ? 'if (t.x < camera - 60) t.gone = true;' : across ? `if (t.x < -50) { t.gone = true; if (t.role === 'bad') score += 5; }` : `if (t.x < -90 || t.x > W + 90 || t.y < -90 || t.y > H + 90) { t.gone = true; if (t.role === 'bad') score += 5; }`}
  }
  things = things.filter((t) => !t.gone);
}
function step(dt) {
  safe -= dt; shield -= dt; slow -= dt;
  moveHero(dt); ${p.move === 'platform' ? '' : p.move === 'flap' ? 'moveGates(dt); ' : 'spawn(dt); '}${p.shoots ? 'moveShots(dt); moveBoss(dt); ' : ''}moveThings(dt);
  if (score >= goal) { level++; goal = goal * 1.35 + 110; say('Level ' + level, W / 2, H / 2, ACCENT); tone(440, 880, 0.3, 'triangle');${p.boss && p.move !== 'platform' ? " if (level % 3 === 0 && !boss) { boss = { x: W / 2, y: -60, hits: 14 + level * 3, full: 14 + level * 3, wait: 2 }; say('Boss!', W / 2, H / 2 + 34, BAD); }" : ''} }${p.clock ? `\n  if (time >= ${p.clock}) finish(true);` : ''}
  hud();
}`]);

  sections.push(['Drawing', `function draw(dt) {
  backdrop(${p.move === 'platform' ? 'camera / 60' : p.move === 'climb' ? 'camera / 50' : 'time * (slow > 0 ? 0.5 : 1)'});${p.move === 'lane' ? `
  c.fillStyle = '#23252e'; c.fillRect(W * 0.13, 0, W * 0.74, H); c.fillStyle = '#ffffff'; c.fillRect(W * 0.14, 0, 5, H); c.fillRect(W * 0.85, 0, 5, H); c.fillStyle = '#ffffffa0';
  for (let i = 1; i < LANES; i++) for (let y = -60 + (time * (230 + level * 30)) % 90; y < H; y += 90) c.fillRect(W * 0.16 + i * W * 0.68 / LANES - 3, y, 6, 44);` : ''}${p.move === 'jump' ? `
  c.fillStyle = DEEP; c.fillRect(0, GROUND + 24, W, H); c.fillStyle = ACCENT; c.fillRect(0, GROUND + 24, W, 5); c.globalAlpha = 0.35; for (let x = -((time * (170 + level * 20)) % 60); x < W; x += 60) c.fillRect(x, GROUND + 42, 26, 4); c.globalAlpha = 1;` : ''}${p.move === 'flap' ? `
  for (const g of gates) for (const [y, h] of [[0, g.top], [g.top + g.open, H]]) { const s = c.createLinearGradient(g.x, 0, g.x + 64, 0); s.addColorStop(0, ACCENT); s.addColorStop(0.35, '#ffffff'); s.addColorStop(0.5, ACCENT); s.addColorStop(1, DEEP); c.fillStyle = s; c.beginPath(); c.roundRect(g.x, y, 64, h, 10); c.fill(); }` : ''}
  c.save();${p.move === 'platform' ? ' c.translate(-camera, 0);' : ''}${/platform|climb/.test(p.move) ? `
  for (const g of ledges) { c.fillStyle = DEEP; c.beginPath(); c.roundRect(g.x, g.y, g.w, ${p.move === 'climb' ? '16' : 'H - g.y + 20'}, 10); c.fill(); c.fillStyle = g.slide ? SECOND : ACCENT; c.beginPath(); c.roundRect(g.x, g.y, g.w, 9, 5); c.fill(); }` : ''}
  for (const t of things) {
    const lift = t.role === 'good' || t.role === 'help' ? Math.sin(time * 4 + (t.bob || 0)) * 4 : 0;
    if (t.role !== 'bad' && t.role !== 'foe') { const g = c.createRadialGradient(t.x, t.y, 2, t.x, t.y, t.size); g.addColorStop(0, '#ffffff77'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(t.x - t.size, t.y - t.size, t.size * 2, t.size * 2); }
    if (!t.life || t.life > 2 || Math.sin(time * 22) > -0.2) sprite(t.icon, t.x, t.y + lift, t.size, t.turn || 0);
  }${p.shoots ? `
  for (const s of shots) { c.fillStyle = s.theirs ? BAD : ACCENT; c.shadowColor = c.fillStyle; c.shadowBlur = 14; c.beginPath(); c.arc(s.x, s.y, s.theirs ? 7 : 5, 0, 7); c.fill(); } c.shadowBlur = 0;
  if (boss) { sprite(FOES[0], boss.x, boss.y, 104); c.fillStyle = '#0008'; c.fillRect(boss.x - 60, boss.y - 72, 120, 9); c.fillStyle = BAD; c.fillRect(boss.x - 60, boss.y - 72, 120 * boss.hits / boss.full, 9); }` : ''}
  if (safe <= 0 || mode !== 'play' || Math.sin(time * 26) > -0.3) sprite(HERO, me.x, me.y, 46, me.turn, ${/free|aim|platform/.test(p.move) ? 'me.face' : '1'});
  if (shield > 0) { c.strokeStyle = SECOND; c.lineWidth = 4; c.globalAlpha = 0.5 + 0.4 * Math.sin(time * 8); c.beginPath(); c.arc(me.x, me.y, 36, 0, 7); c.stroke(); c.globalAlpha = 1; }
  c.restore();
}`]);
  return sections;
}

const HOW = { side: 'Arrow keys, or drag', ship: 'Arrow keys or drag to move, space or hold to fire', free: 'Arrow keys, or point where to go', aim: 'Arrow keys to move, point to aim, it fires by itself', wing: 'Arrow keys, or drag', flap: 'Space or tap to flap', jump: 'Space or tap to jump, twice for a double jump', lane: 'Left and right, or tap a side', platform: 'Arrow keys to run, space to jump, twice for a double jump', climb: 'Left and right, or drag' };
const PAD = { side: ['ArrowLeft', 'ArrowRight'], ship: ['ArrowLeft', ' ', 'ArrowRight'], lane: ['ArrowLeft', 'ArrowRight'], climb: ['ArrowLeft', 'ArrowRight'], platform: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], free: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'], wing: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', ' '], aim: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'], flap: [], jump: [] };

/** In a small window or on a phone the title and scores shrink, so the game itself is what you see. */
const SMALL = `@media (max-width: 560px), (max-height: 760px) {
  .stage { --rest: 158px; }
  body { padding: 10px; } .app { gap: 10px; }
  .top { padding: 8px 12px; gap: 10px; border-radius: 18px; } .top::after { display: none; }
  .top .badge { width: 34px; height: 34px; font-size: 1.1rem; border-radius: 10px; } .top h1 { font-size: 1.15rem; } .top button.icon { width: 40px; height: 40px; min-height: 40px; }
  .stats { grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 6px; border-radius: 16px; } .stat { padding: 5px 10px; border-radius: 11px; } .stat span { font-size: .66rem; } .stat b { font-size: 1rem; }
  .screen { gap: 5px; padding: 10px; font-size: .86rem; } .screen p:first-child { font-size: 1.9rem !important; } .screen .big { font-size: 1.4rem; }
}
`;
export const gameCss = `.stage { position: relative; overflow: hidden; border-radius: var(--round); border: 1px solid color-mix(in srgb, var(--ink) 15%, transparent); box-shadow: 0 30px 80px -30px #000c, 0 0 90px -40px var(--accent); }
/* As wide as fits without the bottom of the game going out of sight. */
.stage { width: max(min(100%, 200px), min(100%, calc((100vh - var(--rest, 270px)) * var(--shape)))); margin-inline: auto; }
canvas { display: block; width: 100%; height: auto; touch-action: none; }
.screen { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 20px; text-align: center; color: #fff; background: radial-gradient(circle, #0006, #000b); backdrop-filter: blur(7px); }
.screen { cursor: pointer; user-select: none; touch-action: manipulation; }
.screen[hidden] { display: none; }
.hint { font-weight: 700; animation: breathe 1.6s ease-in-out infinite; }
@keyframes breathe { 50% { opacity: .45; } }
.screen .big { font-size: clamp(2rem, 8vw, 3.6rem); text-shadow: 0 6px 30px var(--accent); animation: pop .45s; }
.screen p:nth-child(3) { max-width: 34ch; opacity: .86; }
.pad { display: none; justify-content: center; gap: 12px; }
.pad button { flex: 1; max-width: 110px; min-height: 62px; font-size: 1.4rem; touch-action: none; user-select: none; }
@media (pointer: coarse) { .pad { display: flex; } }
`;
const NAMES = { ArrowLeft: ['◀', 'Left'], ArrowRight: ['▶', 'Right'], ArrowUp: ['▲', 'Up'], ArrowDown: ['▼', 'Down'], ' ': ['●', 'Action'] };
const frameHtml = (p) => `  <div class="stats panel"><div class="stat"><span>Score</span><b id="score">0</b></div><div class="stat"><span>${p.label}</span><b id="third"></b></div><div class="stat"><span>Best</span><b id="best">0</b></div></div>
  <div class="stage" style="--shape: ${((p.w ?? 720) / (p.h ?? 460)).toFixed(3)}">
    <canvas id="game" width="${p.w ?? 720}" height="${p.h ?? 460}"></canvas>
    <div class="screen" id="screen"><p style="font-size:3.4rem">${p.badge}</p><p class="big" id="say">Ready?</p><p id="tell">${p.tell}</p><p class="hint" id="hint">Tap or press any key</p></div>
  </div>
  <div class="pad">${(p.pad ?? []).map((k) => `<button data-key="${k}" aria-label="${NAMES[k][1]}">${NAMES[k][0]}</button>`).join('')}</div>
  <p class="sub" style="text-align:center">${p.how}. P pauses.</p>`;
const TOP = '<button class="icon" id="mute" aria-label="Sound">🔊</button><button class="icon" id="pause" aria-label="Pause">⏸</button>';

/** Other canvas games: each one is the same shared kit with its own rules. */
const BOARD = {
  snake: (p) => ({ w: 600, h: 440, label: 'Length', third: 'body.length', lives: 1, pad: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'], how: 'Arrow keys, or swipe', tell: 'Eat to grow. Do not bite yourself.', badge: p.icons[0] ?? '🐍', parts: [['The board', `const S = 20, COLS = W / S, ROWS = H / S, FOOD = ${q(p.icons.length ? p.icons.filter((i) => i !== '🐍').concat('🍎').slice(0, 4) : ['🍎', '🍒', '🍇', '🍓'])};
let body, way, turns, wait, food, bonus, from;
const free = () => { let p; do p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) }; while (body.some((b) => b.x === p.x && b.y === p.y)); return p; };
function setup() { body = [8, 7, 6, 5].map((x) => ({ x, y: 10 })); way = { x: 1, y: 0 }; turns = []; wait = 0; food = { ...free(), icon: FOOD[0] }; bonus = null; }`], ['Turning', `const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
function act(key) { const v = WAYS[key], was = turns.at(-1) ?? way; if (key === 'tap') from = { ...pointer }; if (v && turns.length < 3 && v[0] !== -was.x | v[1] !== -was.y && (v[0] !== was.x || v[1] !== was.y)) turns.push({ x: v[0], y: v[1] }); }
canvas.addEventListener('pointermove', () => { if (!pointer.down || !from) return; const dx = pointer.x - from.x, dy = pointer.y - from.y; if (Math.hypot(dx, dy) > 34) { act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp'); from = { ...pointer }; } });`], ['Rules', `function step(dt) {
  wait -= dt; if (bonus && (bonus.life -= dt) <= 0) bonus = null; if (wait > 0) return;
  wait = Math.max(0.055, 0.135 - body.length * 0.0018); way = turns.shift() ?? way;
  const head = { x: body[0].x + way.x, y: body[0].y + way.y };
  if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || body.slice(0, -1).some((b) => b.x === head.x && b.y === head.y)) { burst(body[0].x * S, body[0].y * S, BAD, 30); return finish(); }
  body.unshift(head); const at = [head.x * S + 10, head.y * S + 10];
  if (head.x === food.x && head.y === food.y) { score += 10; burst(...at, GOOD); say('+10', ...at, GOOD); tone(440, 880, 0.1, 'triangle'); food = { ...free(), icon: choose(FOOD) }; if (Math.random() < 0.25) bonus = { ...free(), life: 6 }; }
  else if (bonus && head.x === bonus.x && head.y === bonus.y) { score += 50; burst(...at, SECOND, 26); say('+50', ...at, SECOND); tone(600, 1300, 0.2, 'triangle'); bonus = null; }
  else body.pop();
  hud();
}`], ['Drawing', `function draw() {
  backdrop(time); c.fillStyle = '#0000003a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff0b'; for (let x = 0; x < COLS; x++) for (let y = x % 2; y < ROWS; y += 2) c.fillRect(x * S, y * S, S, S);
  body.forEach((b, i) => { const k = 1 - i / body.length * 0.55; c.globalAlpha = k; c.fillStyle = i % 2 ? ACCENT : SECOND; c.beginPath(); c.roundRect(b.x * S + 1.5, b.y * S + 1.5, S - 3, S - 3, 7); c.fill(); }); c.globalAlpha = 1;
  const h = body[0], ex = h.x * S + 10 + way.x * 4, ey = h.y * S + 10 + way.y * 4; for (const k of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ex + way.y * 5 * k, ey + way.x * 5 * k, 3.6, 0, 7); c.fill(); c.fillStyle = '#111111'; c.beginPath(); c.arc(ex + way.y * 5 * k + way.x, ey + way.x * 5 * k + way.y, 1.8, 0, 7); c.fill(); }
  sprite(food.icon, food.x * S + 10, food.y * S + 10 + Math.sin(time * 5) * 2, 23); if (bonus) sprite('🌟', bonus.x * S + 10, bonus.y * S + 10, 22 + Math.sin(time * 9) * 4);
}`]] }),
  pong: (p) => ({ label: p.two ? 'Right' : 'Computer', third: 'theirs', lives: 1, pad: ['ArrowUp', 'ArrowDown'], how: p.two ? 'W and S on the left, arrow keys on the right' : 'Arrow keys, or drag', tell: 'First to 7 wins.', badge: '🏓', parts: [['The table', `let left, right, ball, theirs, trail;
function serve(way) { ball = { x: W / 2, y: H / 2, vx: 300 * way, vy: random(-150, 150) }; trail = []; }
function setup() { left = { y: H / 2, size: 96, vy: 0 }; right = { y: H / 2, size: 96, vy: 0 }; theirs = 0; serve(1); }
function act() {}`], ['Rules', `function hit(bat, way) { ball.vx = way * Math.min(760, Math.abs(ball.vx) * 1.06); ball.vy = (ball.y - bat.y) / (bat.size / 2) * 330 + bat.vy * 0.25; tone(way > 0 ? 440 : 330, 620, 0.07, 'square', 0.07); burst(ball.x, ball.y, ACCENT, 8); shake = 2; }
function step(dt) {
  const was = [left.y, right.y];
  ${p.two ? "left.y += ((keys.s ? 1 : 0) - (keys.w ? 1 : 0)) * 420 * dt; right.y += ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * 420 * dt;" : "const way = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); if (way) pointer.used = false; left.y += pointer.used ? (pointer.y - left.y) * 14 * dt : way * 430 * dt;\n  right.y += clamp((ball.vx > 0 ? ball.y : H / 2) - right.y, -1, 1) * Math.min(Math.abs(ball.y - right.y) * 6, 225 + score * 22) * dt;"}
  for (const [bat, y] of [[left, was[0]], [right, was[1]]]) { bat.y = clamp(bat.y, bat.size / 2, H - bat.size / 2); bat.vy = (bat.y - y) / dt; }
  trail.push({ x: ball.x, y: ball.y }); if (trail.length > 14) trail.shift(); ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.y < 10 || ball.y > H - 10) { ball.vy *= -1; ball.y = clamp(ball.y, 10, H - 10); tone(260, 300, 0.05); }
  if (ball.vx < 0 && ball.x < 38 && ball.x > 16 && Math.abs(ball.y - left.y) < left.size / 2 + 10) hit(left, 1);
  if (ball.vx > 0 && ball.x > W - 38 && ball.x < W - 16 && Math.abs(ball.y - right.y) < right.size / 2 + 10) hit(right, -1);
  if (ball.x < -20) { theirs++; tone(200, 80, 0.3, 'sawtooth'); serve(1); if (theirs >= 7) finish(${p.two ? 'true' : ''}); } else if (ball.x > W + 20) { score++; tone(520, 1040, 0.25, 'triangle'); serve(-1); if (score >= 7) finish(true); }
  hud();
}`], ['Drawing', `function draw() {
  backdrop(time * 0.4); c.fillStyle = '#00000055'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff30'; for (let y = 8; y < H; y += 30) c.fillRect(W / 2 - 2, y, 4, 16);
  trail.forEach((t, i) => { c.globalAlpha = i / 30; c.fillStyle = ACCENT; c.beginPath(); c.arc(t.x, t.y, 9 * i / 14, 0, 7); c.fill(); }); c.globalAlpha = 1;
  for (const [bat, x, tint] of [[left, 22, ACCENT], [right, W - 34, SECOND]]) { c.fillStyle = tint; c.shadowColor = tint; c.shadowBlur = 22; c.beginPath(); c.roundRect(x, bat.y - bat.size / 2, 12, bat.size, 6); c.fill(); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ball.x, ball.y, 10, 0, 7); c.fill(); c.shadowBlur = 0;
}`]] }),
  bricks: (p) => ({ h: 500, label: 'Lives', third: "'♥'.repeat(Math.max(0, lives))", lives: 3, pad: ['ArrowLeft', 'ArrowRight'], how: 'Arrow keys, or drag', tell: 'Clear every brick. Catch what falls.', badge: '🧱', parts: [['The wall', `let bat, balls, bricks, drops;
function wall() { const rows = Math.min(8, 3 + level); bricks = []; for (let y = 0; y < rows; y++) for (let x = 0; x < 11; x++) if ((x * 7 + y * 3 + level * 5) % 9) bricks.push({ x: 16 + x * 63, y: 40 + y * 25, w: 58, h: 20, hits: y < level - 2 ? 2 : 1, hue: y / rows }); }
function setup() { bat = { x: W / 2, w: 116 }; drops = []; wall(); balls = [{ x: W / 2, y: H - 70, vx: 150, vy: -330 }]; }
function act() {}`], ['Rules', `function step(dt) {
  const way = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); if (way) pointer.used = false; bat.x = clamp(pointer.used ? pointer.x : bat.x + way * 560 * dt, bat.w / 2, W - bat.w / 2);
  for (const b of balls) {
    b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < 9 || b.x > W - 9) { b.vx *= -1; b.x = clamp(b.x, 9, W - 9); tone(300, 340, 0.04); } if (b.y < 9) { b.vy = Math.abs(b.vy); }
    if (b.vy > 0 && b.y > H - 42 && b.y < H - 20 && Math.abs(b.x - bat.x) < bat.w / 2 + 9) { const speed = Math.min(620, Math.hypot(b.vx, b.vy) * 1.015), turn = (b.x - bat.x) / (bat.w / 2) * 1.05; b.vx = Math.sin(turn) * speed; b.vy = -Math.cos(turn) * speed; tone(360, 520, 0.06, 'square', 0.06); }
    for (const k of bricks) if (!k.gone && b.x > k.x - 8 && b.x < k.x + k.w + 8 && b.y > k.y - 8 && b.y < k.y + k.h + 8) { Math.min(Math.abs(b.x - k.x), Math.abs(b.x - k.x - k.w)) < Math.min(Math.abs(b.y - k.y), Math.abs(b.y - k.y - k.h)) ? b.vx *= -1 : b.vy *= -1; if (--k.hits < 1) { k.gone = true; score += 10; burst(b.x, b.y, ACCENT, 9); tone(520 + k.y * 2, 760, 0.07, 'triangle'); if (Math.random() < 0.14) drops.push({ x: k.x + 28, y: k.y, icon: choose(['↔️', '⚪', '❤️']) }); } break; }
  }
  bricks = bricks.filter((k) => !k.gone); balls = balls.filter((b) => b.y < H + 20);
  for (const d of drops) { d.y += 130 * dt; if (d.y > H - 44 && Math.abs(d.x - bat.x) < bat.w / 2 + 14) { d.gone = true; tone(420, 900, 0.2); if (d.icon === '❤️') lives++; else if (d.icon === '⚪') balls.push({ x: bat.x, y: H - 60, vx: -170, vy: -360 }, { x: bat.x, y: H - 60, vx: 170, vy: -360 }); else bat.w = Math.min(200, bat.w + 26); } }
  drops = drops.filter((d) => !d.gone && d.y < H + 20);
  if (!balls.length) { lives--; shake = 10; tone(200, 60, 0.3, 'sawtooth'); bat.w = 116; if (lives <= 0) return finish(); balls = [{ x: bat.x, y: H - 70, vx: 130, vy: -340 }]; }
  if (!bricks.length) { level++; say('Level ' + level, W / 2, H / 2, ACCENT); wall(); balls = [{ x: bat.x, y: H - 70, vx: 150, vy: -330 - level * 22 }]; }
  hud();
}`], ['Drawing', `function draw() {
  backdrop(time * 0.4); c.fillStyle = '#00000044'; c.fillRect(0, 0, W, H);
  for (const k of bricks) { const g = c.createLinearGradient(k.x, k.y, k.x + k.w, k.y + k.h); g.addColorStop(0, k.hue < 0.5 ? ACCENT : SECOND); g.addColorStop(1, k.hue < 0.5 ? SECOND : ACCENT); c.globalAlpha = k.hits > 1 ? 1 : 0.86; c.fillStyle = g; c.beginPath(); c.roundRect(k.x, k.y, k.w, k.h, 6); c.fill(); c.fillStyle = '#ffffff40'; c.fillRect(k.x + 5, k.y + 3, k.w - 10, 2); if (k.hits > 1) { c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke(); } } c.globalAlpha = 1;
  for (const d of drops) sprite(d.icon, d.x, d.y, 24); c.fillStyle = INK; c.shadowColor = ACCENT; c.shadowBlur = 20; c.beginPath(); c.roundRect(bat.x - bat.w / 2, H - 34, bat.w, 14, 7); c.fill();
  for (const b of balls) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(b.x, b.y, 9, 0, 7); c.fill(); } c.shadowBlur = 0;
}`]] }),
  blocks: () => ({ w: 420, h: 600, label: 'Lines', third: 'lines', lives: 1, pad: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', ' '], how: 'Arrows to move and turn, space to drop', tell: 'Fill a row to clear it.', badge: '🟦', parts: [['Pieces', `const S = 30, COLS = 10, ROWS = 20, PIECES = [[[1, 1, 1, 1]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 0]], [[1, 1, 0], [0, 1, 1]]];
const TINTS = [ACCENT, SECOND, GOOD, BAD, '#ffb03a', '#4cc9f0', '#c77dff'];
let grid, piece, after, bag, wait, lines;
function deal() { if (!bag.length) bag = PIECES.map((_, i) => i).sort(() => Math.random() - 0.5); const i = bag.pop(); return { shape: PIECES[i], tint: TINTS[i], x: 3, y: 0 }; }
function setup() { grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); bag = []; lines = 0; wait = 0.7; piece = deal(); after = deal(); }
const fits = (p, dx = 0, dy = 0, shape = p.shape) => shape.every((row, y) => row.every((v, x) => !v || p.x + x + dx >= 0 && p.x + x + dx < COLS && p.y + y + dy < ROWS && !grid[p.y + y + dy]?.[p.x + x + dx]));`], ['Rules', `function land() {
  piece.shape.forEach((row, y) => row.forEach((v, x) => { if (v) grid[piece.y + y][piece.x + x] = piece.tint; })); tone(160, 90, 0.1, 'square', 0.07);
  const full = grid.map((r, y) => (r.every(Boolean) ? y : -1)).filter((y) => y >= 0); for (const y of full) { for (let x = 0; x < COLS; x++) burst(x * S + 15, y * S + 15, grid[y][x], 3); grid.splice(y, 1); grid.unshift(Array(COLS).fill(null)); }
  if (full.length) { lines += full.length; score += [0, 100, 300, 500, 800][full.length] * level; level = 1 + Math.floor(lines / 8); shake = full.length * 3; say(full.length > 3 ? 'Four at once!' : '+' + [0, 100, 300, 500][full.length], 150, 260, ACCENT); tone(440, 990, 0.25, 'triangle'); }
  piece = after; after = deal(); if (!fits(piece)) finish(); hud();
}
function act(key) {
  if (/ArrowLeft|^a$/.test(key) && fits(piece, -1)) piece.x--; if (/ArrowRight|^d$/.test(key) && fits(piece, 1)) piece.x++;
  if (/ArrowUp|^w$|tap/.test(key)) { const turned = piece.shape[0].map((_, x) => piece.shape.map((r) => r[x]).reverse()); for (const dx of [0, -1, 1, -2, 2]) if (fits(piece, dx, 0, turned)) { piece.x += dx; piece.shape = turned; tone(400, 480, 0.05); break; } }
  if (key === ' ') { while (fits(piece, 0, 1)) { piece.y++; score += 1; } land(); }
}
function step(dt) { wait -= dt * (keys.ArrowDown || keys.s ? 14 : 1); if (wait <= 0) { wait = Math.max(0.09, 0.75 - level * 0.07); fits(piece, 0, 1) ? piece.y++ : land(); } }`], ['Drawing', `function cell(x, y, tint, alpha = 1) { c.globalAlpha = alpha; c.fillStyle = tint; c.beginPath(); c.roundRect(x + 1, y + 1, S - 2, S - 2, 6); c.fill(); c.fillStyle = '#ffffff55'; c.fillRect(x + 6, y + 4, S - 12, 3); c.globalAlpha = 1; }
function draw() {
  backdrop(time * 0.3); c.fillStyle = '#0b0d16e0'; c.fillRect(0, 0, COLS * S, H); c.fillStyle = '#ffffff10'; for (let x = 0; x < COLS; x++) for (let y = x % 2; y < ROWS; y += 2) c.fillRect(x * S, y * S, S, S);
  grid.forEach((r, y) => r.forEach((t, x) => { if (t) cell(x * S, y * S, t); })); let low = 0; while (fits(piece, 0, low + 1)) low++;
  piece.shape.forEach((r, y) => r.forEach((v, x) => { if (v) { cell((piece.x + x) * S, (piece.y + y + low) * S, piece.tint, 0.22); cell((piece.x + x) * S, (piece.y + y) * S, piece.tint); } }));
  c.fillStyle = '#000000aa'; c.beginPath(); c.roundRect(310, 20, 100, 110, 14); c.fill(); c.fillStyle = '#ffffff'; c.font = '700 14px system-ui'; c.textAlign = 'center'; c.fillText('Next', 360, 44); c.save(); c.translate(360 - after.shape[0].length * 10, 62); c.scale(0.66, 0.66); after.shape.forEach((r, y) => r.forEach((v, x) => { if (v) cell(x * S, y * S, after.tint); })); c.restore();
}`]] }),
  maze: (p) => ({ w: 646, h: 476, label: 'Level', third: 'level', lives: 1, pad: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'], how: 'Arrow keys', tell: 'Find the way out before the light runs down.', badge: p.icons[0] ?? '🧭', parts: [['A new maze every time', `const S = 34, COLS = 19, ROWS = 14 - 1, HERO = ${q(p.icons[0] ?? '🧑')}, EXIT = ${q(p.icons[1] ?? '🏁')};
let open, me, gems, light, wait;
function setup() {
  open = Array.from({ length: ROWS }, () => Array(COLS).fill(false)); const path = [[1, 1]]; open[1][1] = true;
  while (path.length) { const [x, y] = path.at(-1), ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => open[y + b]?.[x + a] === false && x + a > 0 && y + b > 0 && x + a < COLS - 1 && y + b < ROWS - 1); if (!ways.length) { path.pop(); continue; } const [a, b] = choose(ways); open[y + b / 2][x + a / 2] = open[y + b][x + a] = true; path.push([x + a, y + b]); }
  for (let i = 0; i < 8; i++) { const x = 1 + Math.floor(Math.random() * (COLS - 2)), y = 1 + Math.floor(Math.random() * (ROWS - 2)); if (x % 2 !== y % 2) open[y][x] = true; }
  me = { x: 1, y: 1, px: 1, py: 1 }; gems = Array.from({ length: 7 }, () => { let g; do g = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) }; while (!open[g.y][g.x]); return g; }); light = Math.max(18, 48 - level * 4); wait = 0;
}`], ['Rules', `const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
function act(key) { const v = WAYS[key]; if (!v || !open[me.y + v[1]]?.[me.x + v[0]]) return; me.x += v[0]; me.y += v[1]; wait = 0.13; tone(220, 260, 0.04, 'triangle', 0.05);
  const g = gems.find((k) => k.x === me.x && k.y === me.y); if (g) { gems.splice(gems.indexOf(g), 1); score += 25; light += 3; burst(me.x * S + 17, me.y * S + 17, GOOD); tone(560, 980, 0.12, 'triangle'); }
  if (me.x === COLS - 2 && me.y === ROWS - 2) { score += 100 + Math.floor(light) * 2; level++; tone(440, 1100, 0.4, 'triangle'); say('Level ' + level, W / 2, H / 2, ACCENT); setup(); } hud(); }
function step(dt) { light -= dt; if (light <= 0) return finish(); wait -= dt; if (wait <= 0) for (const k in WAYS) if (keys[k]) { act(k); break; } me.px += (me.x - me.px) * dt * 16; me.py += (me.y - me.py) * dt * 16; }`], ['Drawing', `function draw() {
  c.fillStyle = BACK; c.fillRect(0, 0, W, H); for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!open[y][x]) { c.fillStyle = (x + y) % 2 ? ACCENT : SECOND; c.globalAlpha = 0.62; c.beginPath(); c.roundRect(x * S + 1, y * S + 1, S - 2, S - 2, 8); c.fill(); } c.globalAlpha = 1;
  for (const g of gems) sprite('💎', g.x * S + 17, g.y * S + 17 + Math.sin(time * 4 + g.x) * 2, 20); sprite(EXIT, (COLS - 2) * S + 17, (ROWS - 2) * S + 17, 28); const x = me.px * S + 17, y = me.py * S + 17; sprite(HERO, x, y, 28);
  const see = 90 + light * 5 + Math.sin(time * 7) * 4, dark = c.createRadialGradient(x, y, see * 0.35, x, y, see); dark.addColorStop(0, '#00000000'); dark.addColorStop(1, '#000000e8'); c.fillStyle = dark; c.fillRect(0, 0, W, H);
  c.fillStyle = light < 8 ? BAD : ACCENT; c.fillRect(0, H - 6, W * Math.min(1, light / 48), 6);
}`]] }),
  stack: () => ({ w: 480, h: 580, label: 'Floors', third: 'tower.length - 1', lives: 1, pad: [' '], how: 'Space or tap to drop', tell: 'Drop each floor on the one below.', badge: '🏗️', parts: [['The tower', `let tower, moving, chips, look, perfect;
const tint = (n) => 'hsl(' + (${'${H0}'} + n * 9) % 360 + ' 82% 60%)';
function setup() { tower = [{ x: 140, w: 200 }]; chips = []; look = 0; perfect = 0; moving = { x: 0, w: 200, way: 1 }; }`], ['Rules', `function act(key) {
  if (!/tap| |ArrowDown|Enter/.test(key)) return; const under = tower.at(-1), from = Math.max(under.x, moving.x), to = Math.min(under.x + under.w, moving.x + moving.w), y = H - 60 - tower.length * 30 + look;
  if (to <= from) { chips.push({ x: moving.x, y, w: moving.w, vy: 0, n: tower.length }); return finish(); }
  if (Math.abs(moving.x - under.x) < 7) { perfect++; tower.push({ x: under.x, w: Math.min(220, under.w + (perfect > 2 ? 10 : 0)) }); score += 25 * Math.min(4, perfect); say(perfect > 1 ? 'Perfect x' + perfect : 'Perfect', W / 2, y, GOOD); tone(440 + perfect * 70, 880 + perfect * 70, 0.18, 'triangle'); burst(W / 2, y, GOOD, 18); }
  else { perfect = 0; chips.push({ x: moving.x < under.x ? moving.x : to, y, w: moving.w - (to - from), vy: 0, n: tower.length }); tower.push({ x: from, w: to - from }); score += 10; tone(260, 180, 0.1, 'square', 0.07); shake = 3; }
  const way = tower.length % 2 ? 1 : -1, w = tower.at(-1).w; moving = { x: way > 0 ? -w : W, w, way }; hud();
}
function step(dt) { moving.x += moving.way * (170 + tower.length * 9) * dt; if (moving.x > W - moving.w && moving.way > 0 || moving.x < 0 && moving.way < 0) moving.way *= -1; look += (Math.max(0, tower.length * 30 - 260) - look) * dt * 5; }`], ['Drawing', `function draw(dt) {
  backdrop(look / 40); const bar = (x, y, w, n) => { c.fillStyle = tint(n); c.beginPath(); c.roundRect(x, y, w, 29, 5); c.fill(); c.fillStyle = '#ffffff50'; c.fillRect(x + 4, y + 3, Math.max(0, w - 8), 4); c.fillStyle = '#00000030'; c.fillRect(x, y + 22, w, 7); };
  tower.forEach((t, n) => bar(t.x, H - 60 - n * 30 + look, t.w, n)); if (mode === 'play') bar(moving.x, H - 60 - tower.length * 30 + look, moving.w, tower.length);
  for (const k of chips) { k.vy += 900 * dt; k.y += k.vy * dt; bar(k.x, k.y, k.w, k.n); } chips = chips.filter((k) => k.y < H + 40);
}`]] })
};

/** Games played on a board of buttons. They share the screens of the others but need no drawing. */
const TABLE = {
  line: (p) => { const four = p.kind === 'line4', n = four ? 7 : /five|gomoku/.test(p.text) ? 9 : 3, rows = four ? 6 : n, need = four ? 4 : n === 9 ? 5 : 3, a = p.icons[0] ?? (four ? '🔴' : '✕'), b = p.icons[1] ?? (four ? '🟡' : '◯'); return { css: `.board { grid-template-columns: repeat(${n}, 1fr); max-width: min(${n === 3 ? 380 : 560}px, 66vh); }\n.cell { aspect-ratio: 1; font-size: clamp(1.1rem, ${n === 3 ? 13 : 7}vw, ${n === 3 ? '3.6rem' : '2.2rem'}); ${four ? 'border-radius: 50%;' : ''} }`, badge: a, tell: `Get ${need} in a row.`, stats: ['You', 'Draws', p.two ? 'Friend' : 'Computer'], tools: p.two ? '' : '<select id="skill" aria-label="Difficulty" style="width:auto"><option value="0.45">Easy</option><option value="0.85" selected>Medium</option><option value="1">Hard</option></select>', parts: [['The rules', `const COLS = ${n}, ROWS = ${rows}, NEED = ${need}, ME = ${q(a)}, THEM = ${q(b)};
let cells, turn, over, wins = JSON.parse(localStorage.getItem(SAVE) || '[0,0,0]');
const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? undefined : cells[y * COLS + x]);
function lineFrom(i, who) { const x = i % COLS, y = Math.floor(i / COLS); for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const row = [i]; for (const k of [1, -1]) for (let d = 1; at(x + a * d * k, y + b * d * k) === who; d++) row.push((y + b * d * k) * COLS + x + a * d * k); if (row.length >= NEED) return row; } return null; }
const spots = () => ${four ? 'Array.from({ length: COLS }, (_, x) => { for (let y = ROWS - 1; y >= 0; y--) if (!at(x, y)) return y * COLS + x; return -1; }).filter((i) => i >= 0)' : 'cells.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0)'};`], ['The other player', `// It tries every move, answers for you, and picks the one that leaves you worst off.
function worth(i, who) { const x = i % COLS, y = Math.floor(i / COLS); let sum = 0; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (let s = 1 - NEED; s <= 0; s++) { let mine = 0, theirs = 0; for (let d = 0; d < NEED; d++) { const v = at(x + a * (s + d), y + b * (s + d)); if (v === undefined) { theirs = mine = 1; break; } if (v === who) mine++; else if (v) theirs++; } if (!(mine && theirs)) sum += mine ? 9 ** mine : theirs ? 7 ** theirs : 1; } return sum; }
function search(who, deep, low, high) { const free = spots(); if (!free.length || !deep) return 0; let top = -1e9; for (const i of free.sort((p, q) => worth(q, who) - worth(p, who)).slice(0, 7)) { cells[i] = who; const v = lineFrom(i, who) ? 1000 + deep : -search(who === ME ? THEM : ME, deep - 1, -high, -low); cells[i] = null; if (v > top) top = v; if (top > low) low = top; if (low >= high) break; } return top; }
function reply() { const free = spots(), skill = Number($('skill')?.value ?? 1); if (Math.random() > skill) return free[Math.floor(Math.random() * free.length)]; let best = free[0], top = -1e9; for (const i of free.sort((p, q) => worth(q, THEM) - worth(p, THEM)).slice(0, 9)) { cells[i] = THEM; const v = lineFrom(i, THEM) ? 5000 : -search(ME, ${four ? 4 : n === 9 ? 1 : 8}, -1e9, 1e9) + worth(i, THEM) / 1e6; cells[i] = null; if (v > top) { top = v; best = i; } } return best; }`], ['Playing', `function show(row = []) { $('board').querySelectorAll('.cell').forEach((b, i) => { const v = cells[i] ?? ''; if (b.textContent !== v) { b.textContent = v; b.classList.toggle('in', Boolean(v)); } b.classList.toggle('win', row.includes(i)); b.style.color = v === ME ? 'var(--accent)' : 'var(--second)'; }); ['a', 'b', 'c'].forEach((id, i) => { $(id).textContent = wins[i]; }); }
function end(text, who, row) { over = true; wins[who]++; localStorage.setItem(SAVE, JSON.stringify(wins)); $('tell').textContent = text; show(row); who === 0 ? cheer() : tone(260, 130, 0.4); }
function put(i, who) { cells[i] = who; tone(who === ME ? 440 : 330, who === ME ? 620 : 420, 0.09, 'triangle'); const row = lineFrom(i, who); if (row) return end(who === ME ? 'You win!' : '${p.two ? 'Your friend wins!' : 'The computer wins.'}', who === ME ? 0 : 2, row); if (!spots().length) return end('A draw.', 1, []); turn = who === ME ? THEM : ME; $('tell').textContent = turn === ME ? 'Your turn.' : '${p.two ? "Your friend\\'s turn." : 'Thinking…'}'; show(); }
function play(i) { if (over${p.two ? '' : ' || turn !== ME'}) return; ${four ? 'i = spots().find((s) => s % COLS === i % COLS) ?? -1;' : 'if (cells[i]) return;'} if (i < 0) return; put(i, turn); ${p.two ? '' : 'if (!over) setTimeout(() => { if (!over && turn === THEM) put(reply(), THEM); }, 380);'} }
function fresh() { cells = Array(COLS * ROWS).fill(null); turn = ME; over = false; $('tell').textContent = 'Your turn.'; show(); }
for (let i = 0; i < COLS * ROWS; i++) { const b = document.createElement('button'); b.className = 'cell'; b.setAttribute('aria-label', 'Square ' + (i + 1)); b.onclick = () => play(i); $('board').append(b); }
$('again').onclick = fresh; fresh();`]] }; },
  pairs: (p) => ({ css: '.board { grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); max-width: 620px; }\n.cell { aspect-ratio: .82; font-size: 2.1rem; transform-style: preserve-3d; transition: transform .35s; }\n.cell.up { background: linear-gradient(140deg, var(--accent), var(--second)); transform: rotateY(180deg); }\n.cell.up span { display: inline-block; transform: scaleX(-1); }\n.cell.win { opacity: .55; }', badge: p.icons[0] ?? '🃏', tell: 'Find every pair.', stats: ['Moves', 'Time', 'Best'], tools: '<select id="size" aria-label="Size" style="width:auto"><option value="6">Easy</option><option value="8" selected>Medium</option><option value="12">Hard</option></select>', parts: [['The cards', `const FACES = [...new Set(${q([...p.icons, ...(/animal|pet|zoo/.test(p.text) ? ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐵', '🐔', '🐧', '🐙', '🦄', '🐢'] : /food|fruit/.test(p.text) ? ['🍎', '🍌', '🍇', '🍓', '🍍', '🥝', '🍒', '🍉', '🍑', '🍋', '🥕', '🌽'] : /space/.test(p.text) ? ['🚀', '🪐', '🌙', '⭐', '☄️', '👽', '🛰️', '🌍', '🛸', '🔭', '🌞', '👨‍🚀'] : ['🎈', '🎸', '🚀', '🌵', '🦊', '🍩', '⚽', '🎲', '🐙', '🌈', '👑', '🍕'])])})];
let cards, open, moves, started, timer, busy;
const best = () => JSON.parse(localStorage.getItem(SAVE) || '{}');
function count() { $('a').textContent = moves; $('b').textContent = started ? Math.floor((Date.now() - started) / 1000) + ' s' : '0 s'; $('c').textContent = best()[$('size').value] ?? '–'; }`], ['Playing', `function flip(i) {
  const k = cards[i]; if (busy || k.up || k.done) return; if (!started) { started = Date.now(); timer = setInterval(count, 500); }
  k.up = true; open.push(k); tone(380, 460, 0.06, 'triangle'); show(); if (open.length < 2) return; moves++; count(); const [a, b] = open; open = [];
  if (a.face === b.face) { a.done = b.done = true; tone(520, 880, 0.16, 'triangle'); show(); if (cards.every((x) => x.done)) { clearInterval(timer); const b2 = best(), s = $('size').value, record = !b2[s] || moves < b2[s]; if (record) { b2[s] = moves; localStorage.setItem(SAVE, JSON.stringify(b2)); } $('tell').textContent = (record ? 'New best: ' : 'Done in ') + moves + ' moves!'; count(); cheer(); } }
  else { busy = true; setTimeout(() => { a.up = b.up = false; busy = false; show(); }, 750); }
}
function show() { [...$('board').children].forEach((b, i) => { const k = cards[i]; b.className = 'cell' + (k.up ? ' up' : '') + (k.done ? ' win' : ''); b.replaceChildren(); const face = document.createElement('span'); face.textContent = k.up ? k.face : '✦'; b.append(face); }); }
function fresh() {
  clearInterval(timer); const faces = FACES.slice(0, Number($('size').value)); cards = [...faces, ...faces].map((face) => ({ face, up: false, done: false })); for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  open = []; moves = 0; started = 0; busy = false; $('tell').textContent = 'Find every pair.'; $('board').replaceChildren(...cards.map((_, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', 'Card ' + (i + 1)); b.onclick = () => flip(i); return b; })); show(); count();
}
$('size').onchange = fresh; $('again').onclick = fresh; fresh();`]] }),
  merge: () => ({ css: '.board { grid-template-columns: repeat(4, 1fr); max-width: 440px; touch-action: none; }\n.cell { aspect-ratio: 1; display: grid; place-items: center; font: 800 clamp(1.3rem, 7vw, 2.1rem)/1 system-ui; border-radius: 16px; }\n.cell.in { animation: pop .18s; }', badge: '🔢', tell: 'Slide to join equal numbers.', stats: ['Score', 'Best', 'Top tile'], tools: '<button id="undo">Undo</button>', parts: [['Sliding', `const N = 4; let grid, score, past, won;
const add = () => { const free = grid.flatMap((r, y) => r.map((v, x) => (v ? null : [x, y]))).filter(Boolean); if (free.length) { const [x, y] = free[Math.floor(Math.random() * free.length)]; grid[y][x] = Math.random() < 0.9 ? 2 : 4; } };
function squeeze(row) { const list = row.filter(Boolean), out = []; for (let i = 0; i < list.length; i++) if (list[i] === list[i + 1]) { out.push(list[i] * 2); score += list[i] * 2; i++; } else out.push(list[i]); while (out.length < N) out.push(0); return out; }
const flip = (g) => g.map((r) => [...r].reverse()), turn = (g) => g[0].map((_, i) => g.map((r) => r[i]));
function moved(g, way) { if (way === 'left') return g.map(squeeze); if (way === 'right') return flip(flip(g).map(squeeze)); if (way === 'up') return turn(turn(g).map(squeeze)); return turn(flip(flip(turn(g)).map(squeeze))); }
const stuck = () => { const was = score, same = ['left', 'right', 'up', 'down'].every((w) => String(moved(grid, w)) === String(grid)); score = was; return same; };`], ['Playing', `function go(way) {
  const before = score, next = moved(grid, way); if (String(next) === String(grid)) { score = before; return; } past.push([grid, before]); grid = next; add(); tone(score > before ? 420 : 240, score > before ? 700 : 260, 0.08, 'triangle'); show();
  if (!won && grid.flat().includes(2048)) { won = true; $('tell').textContent = 'You made 2048! Keep going.'; cheer(); } else if (stuck()) { $('tell').textContent = 'No moves left. Score ' + score + '.'; tone(260, 90, 0.5, 'sawtooth'); }
}
function show() { const best = Math.max(score, Number(localStorage.getItem(SAVE) || 0)); localStorage.setItem(SAVE, best); $('a').textContent = score; $('b').textContent = best; $('c').textContent = Math.max(...grid.flat());
  $('board').replaceChildren(...grid.flat().map((v) => { const d = document.createElement('div'); d.className = 'cell' + (v ? ' in' : ''); d.textContent = v || ''; if (v) { const k = Math.log2(v); d.style.background = 'color-mix(in srgb, var(--second) ' + Math.min(100, k * 9) + '%, var(--accent))'; d.style.color = 'var(--on)'; } return d; })); }
function fresh() { grid = Array.from({ length: N }, () => Array(N).fill(0)); score = 0; past = []; won = false; add(); add(); $('tell').textContent = 'Slide to join equal numbers.'; show(); }
addEventListener('keydown', (e) => { const w = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key]; if (w) { e.preventDefault(); go(w); } });
let from; $('board').addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; }); addEventListener('pointerup', (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (Math.hypot(dx, dy) > 24) go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); });
$('undo').onclick = () => { const p = past.pop(); if (p) { [grid, score] = p; show(); } }; $('again').onclick = fresh; fresh();`]] }),
  mines: () => ({ css: '.board { grid-template-columns: repeat(var(--n, 9), 1fr); gap: 4px; max-width: min(520px, 64vh); }\n.cell { aspect-ratio: 1; min-height: 0; padding: 0; border-radius: 9px; font-weight: 800; font-size: clamp(.8rem, 3.6vw, 1.15rem); }\n.cell.up { background: color-mix(in srgb, var(--ink) 4%, transparent); box-shadow: none; }', badge: '💣', tell: 'Tap to open. Hold or right-click to flag.', stats: ['Mines', 'Time', 'Best'], tools: '<select id="size" aria-label="Size" style="width:auto"><option value="9,10">Easy</option><option value="12,24" selected>Medium</option><option value="14,40">Hard</option></select><button id="flag" aria-pressed="false">🚩 Flag mode</button>', parts: [['The field', `let N, mines, cells, started, timer, over, flagging = false;
const round = (i) => { const x = i % N, y = Math.floor(i / N), out = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < N && y + b >= 0 && y + b < N) out.push((y + b) * N + x + a); return out; };
function lay(first) { const safe = new Set([first, ...round(first)]), free = cells.map((_, i) => i).filter((i) => !safe.has(i)).sort(() => Math.random() - 0.5); for (const i of free.slice(0, mines)) cells[i].mine = true; cells.forEach((k, i) => { k.near = round(i).filter((j) => cells[j].mine).length; }); started = Date.now(); timer = setInterval(count, 500); }
const record = () => JSON.parse(localStorage.getItem(SAVE) || '{}');
function count() { $('a').textContent = mines - cells.filter((k) => k.flag).length; $('b').textContent = started ? Math.floor((Date.now() - started) / 1000) + ' s' : '0 s'; const r = record()[N]; $('c').textContent = r ? r + ' s' : '–'; }`], ['Playing', `const TINT = ['', '#5aa9ff', '#4cd38a', '#ff7b7b', '#b48cff', '#ffb347', '#4fd8d8', '#ff8ad1', '#ffffff'];
function show() { [...$('board').children].forEach((b, i) => { const k = cells[i]; b.className = 'cell' + (k.up ? ' up' : ''); b.textContent = k.up ? (k.mine ? '💣' : k.near || '') : k.flag ? '🚩' : ''; b.style.color = TINT[k.near] || ''; }); count(); }
function dig(i) {
  if (over || cells[i].flag) return; if (flagging && !cells[i].up) return mark(i); if (!started) lay(i); if (cells[i].up) { if (round(i).filter((j) => cells[j].flag).length === cells[i].near) for (const j of round(i)) if (!cells[j].up && !cells[j].flag) reveal(j); } else reveal(i);
  if (!over && cells.every((k) => k.up || k.mine)) { over = true; clearInterval(timer); const s = Math.max(1, Math.floor((Date.now() - started) / 1000)), r = record(); if (!r[N] || s < r[N]) { r[N] = s; localStorage.setItem(SAVE, JSON.stringify(r)); } $('tell').textContent = 'Cleared in ' + s + ' seconds!'; cheer(); } show();
}
function reveal(i) { const todo = [i]; while (todo.length) { const j = todo.pop(), k = cells[j]; if (k.up || k.flag) continue; k.up = true; if (k.mine) { over = true; clearInterval(timer); for (const m of cells) if (m.mine) m.up = true; $('tell').textContent = 'Boom. Try again.'; tone(160, 40, 0.6, 'sawtooth'); return; } if (!k.near) todo.push(...round(j)); } tone(420, 500, 0.05, 'triangle'); }
function mark(i) { if (over || cells[i].up) return; cells[i].flag = !cells[i].flag; tone(600, 660, 0.05); show(); }
function fresh() { clearInterval(timer); [N, mines] = $('size').value.split(',').map(Number); cells = Array.from({ length: N * N }, () => ({ mine: false, up: false, flag: false, near: 0 })); started = 0; over = false; $('board').style.setProperty('--n', N); $('tell').textContent = 'Tap to open. Hold or right-click to flag.'; $('board').replaceChildren(...cells.map((_, i) => { const b = document.createElement('button'); let hold, held = false; b.setAttribute('aria-label', 'Square ' + (i + 1)); b.onclick = () => { if (!held) dig(i); held = false; }; b.oncontextmenu = (e) => { e.preventDefault(); mark(i); }; b.ontouchstart = () => { hold = setTimeout(() => { held = true; mark(i); }, 420); }; b.ontouchend = () => clearTimeout(hold); return b; })); show(); }
$('flag').onclick = () => { flagging = !flagging; $('flag').setAttribute('aria-pressed', flagging); $('flag').classList.toggle('main', flagging); }; $('size').onchange = fresh; $('again').onclick = fresh; fresh();`]] }),
  whack: (p) => ({ css: '.board { grid-template-columns: repeat(3, 1fr); max-width: 520px; }\n.cell { aspect-ratio: 1; overflow: hidden; font-size: clamp(2.4rem, 13vw, 4.2rem); border-radius: 50%; background: radial-gradient(circle at 50% 70%, #0009, color-mix(in srgb, var(--accent) 24%, #0006)); }\n.cell span { display: inline-block; transform: translateY(120%); transition: transform .12s; }\n.cell.up span { transform: none; }\n.cell.hit { background: var(--good); }', badge: p.icons[0] ?? '🐹', tell: 'Tap them before they hide. Tap any hole to begin.', stats: ['Score', 'Time', 'Best'], tools: '', again: null, parts: [['Popping up', `const FACE = ${q(p.icons[0] ?? '🐹')}, BOMB = '💣'; let score, left, playing = false, ended = 0, clock, streak;
const holes = Array.from({ length: 9 }, (_, i) => { const b = document.createElement('button'), s = document.createElement('span'); b.className = 'cell'; b.setAttribute('aria-label', 'Hole ' + (i + 1)); b.append(s); b.onpointerdown = () => tap(i); $('board').append(b); return { b, s, up: false }; });
function count() { $('a').textContent = score; $('b').textContent = Math.ceil(left) + ' s'; $('c').textContent = localStorage.getItem(SAVE) || 0; }
function pop() { if (!playing) return; const free = holes.filter((h) => !h.up), h = free[Math.floor(Math.random() * free.length)], stay = 520 + left * 18; if (h) { h.up = true; h.bomb = Math.random() < 0.16; h.s.textContent = h.bomb ? BOMB : FACE; h.b.classList.add('up'); h.timer = setTimeout(() => hide(h), stay); } setTimeout(pop, 260 + left * 15 + Math.random() * 240); }
function hide(h) { h.up = false; h.b.classList.remove('up'); }`], ['Rules', `function tap(i) { const h = holes[i]; if (!playing) { if (Date.now() - ended > 1200) fresh(); return; } if (!h.up) { streak = 0; return; } clearTimeout(h.timer); hide(h); if (h.bomb) { score = Math.max(0, score - 30); streak = 0; tone(180, 50, 0.3, 'sawtooth'); } else { streak++; score += 10 * Math.min(5, 1 + Math.floor(streak / 4)); h.b.classList.add('hit'); setTimeout(() => h.b.classList.remove('hit'), 140); tone(420 + streak * 30, 820, 0.08, 'triangle'); } count(); }
function fresh() { if (playing) return; score = 0; left = 30; streak = 0; playing = true; $('tell').textContent = 'Go!'; clock = setInterval(() => { left--; count(); if (left <= 0) { clearInterval(clock); playing = false; ended = Date.now(); const best = Number(localStorage.getItem(SAVE) || 0); if (score > best) { localStorage.setItem(SAVE, score); cheer(); } $('tell').textContent = score > best ? 'New best: ' + score + '!' : 'Time! You scored ' + score + '.'; $('tell').textContent += ' Tap a hole to go again.'; count(); } }, 1000); count(); pop(); }
score = 0; left = 30; count();`]] }),
  simon: () => ({ css: '.board { grid-template-columns: 1fr 1fr; max-width: 400px; gap: 14px; }\n.cell { aspect-ratio: 1; opacity: .5; transition: opacity .1s, transform .1s, box-shadow .1s; background: var(--t); }\n.cell.up { opacity: 1; transform: scale(1.04); box-shadow: 0 0 50px var(--t); }', badge: '🎨', tell: 'Watch, then repeat. Tap any colour to begin.', stats: ['Round', 'Speed', 'Best'], tools: '', again: null, parts: [['Watch and repeat', `const TINTS = ['#2fbf71', '#ef476f', '#ffd166', '#3a86ff'], NOTES = [330, 440, 554, 659]; let order = [], at = 0, open = false, idle = true;
const pads = TINTS.map((t, i) => { const b = document.createElement('button'); b.className = 'cell'; b.style.setProperty('--t', t); b.setAttribute('aria-label', ['Green', 'Red', 'Yellow', 'Blue'][i]); b.onclick = () => press(i); $('board').append(b); return b; });
const pace = () => Math.max(190, 560 - order.length * 28), rest = (ms) => new Promise((r) => setTimeout(r, ms));
function count() { $('a').textContent = order.length; $('b').textContent = pace() + ' ms'; $('c').textContent = localStorage.getItem(SAVE) || 0; }
async function flash(i, ms) { pads[i].classList.add('up'); tone(NOTES[i], NOTES[i], ms / 1000, 'triangle', 0.2); await rest(ms); pads[i].classList.remove('up'); }
async function next() { open = false; order.push(Math.floor(Math.random() * 4)); count(); $('tell').textContent = 'Watch…'; await rest(500); for (const i of order) { await flash(i, pace()); await rest(90); } at = 0; open = true; $('tell').textContent = 'Your turn.'; }
function press(i) { if (idle) { idle = false; order = []; next(); return; } if (!open) return; flash(i, 180); if (order[at] !== i) { open = false; const done = order.length - 1, best = Number(localStorage.getItem(SAVE) || 0); if (done > best) { localStorage.setItem(SAVE, done); cheer(); } $('tell').textContent = 'That was round ' + order.length + '. ' + (done > best ? 'New best!' : 'Not quite.') + ' Tap a colour to go again.'; tone(150, 80, 0.5, 'sawtooth'); setTimeout(() => { idle = true; }, 900); count(); return; } if (++at === order.length) { open = false; setTimeout(next, 650); } }
count();`]] }),
  clicker: (p) => ({ css: '.board { max-width: 100%; justify-items: center; }\n.coin { width: min(52vw, 210px); aspect-ratio: 1; border-radius: 50%; font-size: clamp(4rem, 20vw, 6.4rem); background: radial-gradient(circle at 35% 25%, #fff6, transparent 40%), linear-gradient(140deg, var(--accent), var(--second)); box-shadow: 0 30px 70px -24px var(--accent), inset 0 -12px 30px #0004; }\n.shop { display: grid; gap: 10px; width: 100%; }\n.shop button { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; text-align: left; min-height: 62px; border-radius: calc(var(--round) * .7); }\n.shop small { display: block; font-weight: 500; opacity: .7; margin-top: 4px; }', badge: p.icons[0] ?? '🪙', tell: 'Tap to earn. Buy help to earn while you rest.', stats: ['You have', 'Each second', 'Each tap'], tools: '', again: 'Start over', parts: [['The shop', `const FACE = ${q(p.icons[0] ?? '🪙')};
const SHOP = [['Better tap', '👆', 15, 0, 1], ['Helper', '🧑‍🔧', 40, 1, 0], ['Workshop', '🏠', 260, 8, 0], ['Factory', '🏭', 1900, 52, 0], ['Rocket line', '🚀', 15000, 380, 0], ['New planet', '🪐', 120000, 2800, 0]].map(([name, icon, cost, each, tap]) => ({ name, icon, cost, each, tap }));
let game = { have: 0, own: SHOP.map(() => 0), at: Date.now(), ...JSON.parse(localStorage.getItem(SAVE) || '{}') };
const price = (i) => Math.ceil(SHOP[i].cost * 1.15 ** game.own[i]), each = () => SHOP.reduce((n, s, i) => n + s.each * game.own[i], 0), tap = () => 1 + game.own[0] + Math.floor(each() * 0.04);
const short = (n) => { const k = ['', 'K', 'M', 'B', 'T'], i = Math.min(4, Math.max(0, Math.floor(Math.log10(Math.max(1, n)) / 3))); return (n / 1000 ** i).toFixed(i ? 2 : 0) + k[i]; };`], ['Playing', `const coin = document.createElement('button'), shop = document.createElement('div'); coin.className = 'coin'; coin.textContent = FACE; coin.setAttribute('aria-label', 'Earn'); shop.className = 'shop'; $('board').append(coin, shop);
const rows = SHOP.map((s, i) => { const b = document.createElement('button'), a = document.createElement('span'), m = document.createElement('span'), e = document.createElement('b'), n = document.createElement('span'), t = document.createElement('small'); a.textContent = s.icon; a.style.fontSize = '1.7rem'; n.textContent = s.name; m.append(n, t); b.append(a, m, e); b.onclick = () => { const p = price(i); if (game.have < p) return; game.have -= p; game.own[i]++; tone(420, 840, 0.14, 'triangle'); show(); }; shop.append(b); return { b, t, e }; });
function show() { $('a').textContent = short(Math.floor(game.have)); $('b').textContent = short(each()); $('c').textContent = short(tap()); rows.forEach((r, i) => { const s = SHOP[i]; r.t.textContent = (s.tap ? '+1 each tap' : '+' + short(s.each) + ' each second') + ' · you have ' + game.own[i]; r.e.textContent = short(price(i)); r.b.disabled = game.have < price(i); }); }
coin.onclick = () => { game.have += tap(); tone(520, 700, 0.05, 'triangle', 0.08); coin.animate([{ transform: 'scale(.93)' }, { transform: 'scale(1)' }], 130); show(); };
const away = Math.min(28800, (Date.now() - game.at) / 1000) * each() * 0.5; if (away > 1) { game.have += away; $('tell').textContent = 'Welcome back! You earned ' + short(away) + ' while away.'; }
let turns = 0; setInterval(() => { game.have += each() / 10; if (++turns % 30 === 0) { game.at = Date.now(); localStorage.setItem(SAVE, JSON.stringify(game)); } show(); }, 100);
$('again').onclick = () => { game = { have: 0, own: SHOP.map(() => 0), at: Date.now() }; localStorage.setItem(SAVE, JSON.stringify(game)); show(); }; show();`]] })
};
const tableKit = (p) => `const $ = (id) => document.getElementById(id), SAVE = ${q(`${p.slug}-save`)};
let audio;
function tone(from, to, length, type = 'sine', volume = 0.12) {
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + length);
}
function cheer() {
  [523, 659, 784, 1047].forEach((n, i) => setTimeout(() => tone(n, n, 0.22, 'triangle'), i * 110));
  for (let i = 0; i < 46; i++) { const s = document.createElement('i'); s.className = 'confetti'; s.style.left = Math.random() * 100 + 'vw'; s.style.background = ['var(--accent)', 'var(--second)', 'var(--good)', '#ffd166'][i % 4]; s.style.animationDelay = Math.random() * 0.5 + 's'; document.body.append(s); setTimeout(() => s.remove(), 2800); }
}`;
export const tableCss = `.board { display: grid; gap: 10px; width: 100%; margin: 6px auto; }
.cell { width: 100%; padding: 0; border-radius: calc(var(--round) * .6); background: color-mix(in srgb, var(--ink) 9%, transparent); }
.cell.in { animation: pop .22s; }
.cell.win { box-shadow: 0 0 0 3px var(--good), 0 0 34px -4px var(--good); }
.told { text-align: center; font-weight: 650; min-height: 1.6em; }
.confetti { position: fixed; top: -14px; width: 9px; height: 15px; border-radius: 2px; pointer-events: none; animation: fall 2.3s ease-in forwards; }
@keyframes fall { to { transform: translateY(105vh) rotate(700deg); opacity: .2; } }
`;

/** Everything one game needs: its own styles, its page and its script in named parts. */
export function game(p, l) {
  if (p.kind === 'arcade') {
    const full = { ...p, label: p.clock ? 'Time' : 'Lives', third: p.clock ? `Math.max(0, Math.ceil(${p.clock} - time)) + ' s'` : "'♥'.repeat(Math.max(0, lives))" }, does = [p.goods.length && `${p.miss ? 'Catch' : 'Collect'} the ${p.goods.map((x) => x.name).join(' and ')}.${p.miss ? ' Each one you miss costs a life.' : ''}`, p.shoots && `Shoot the ${p.foes.map((x) => x.name).join(' and ')}.`, p.bads.length && `Stay away from the ${p.bads.map((x) => x.name).join(' and ')}.`].filter(Boolean).join(' ');
    return { css: gameCss + SMALL, top: TOP, badge: p.hero, html: frameHtml({ ...full, tell: does, how: HOW[p.move], pad: PAD[p.move], badge: p.hero }), script: [['Set up', kit(full, l)], ['The scene', /free|aim/.test(p.move) && GROUNDS[l.scene] ? ground(...GROUNDS[l.scene]) : SCENES[l.scene]], ...arcade(full), ['Screens, keys and the main loop', shell(full).trim()]], about: does };
  }
  const board = BOARD[p.kind]?.(p);
  if (board) { const full = { ...p, ...board }; return { css: gameCss + SMALL, top: TOP, badge: board.badge, html: frameHtml(full), script: [['Set up', kit(full, l)], ['The scene', SCENES[l.scene]], ...board.parts.map(([t, s]) => [t, s.replace('${H0}', String(Math.round(l.h)))]), ['Screens, keys and the main loop', shell(full).trim()]], about: board.tell }; }
  const t = (CLASSICS[p.kind] ?? TABLE[/^line/.test(p.kind) ? 'line' : p.kind])(p);
  return { css: `${tableCss}${t.css}\n${SMALL}`, top: '', badge: t.badge, html: `  <div class="stats panel">${t.stats.map((s, i) => `<div class="stat"><span>${s}</span><b id="${'abc'[i]}">0</b></div>`).join('')}</div>
  <div class="panel">
    <p class="told" id="tell">${t.tell}</p>
    <div class="board" id="board"></div>
    ${t.again === null && !t.tools ? '' : `<div class="row mid" style="margin-top:16px">${t.again === null ? '' : `<button class="main" id="again">${t.again ?? 'New game'}</button>`}${t.tools}</div>`}
  </div>`, script: [['Set up', tableKit(p)], ...t.parts], about: t.tell };
}
