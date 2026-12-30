# How Tide works

## How it fits together

```
server.mjs            hands out files; does the work itself only for browsers that can't
app/                  the interface
  app.js              chats, menus, loading screen
  render.js           Markdown, the code window, live preview
  sw.js               keeps the app's files, so Tide opens offline
  local/worker.js     runs the engine in the background of the page
  local/host.mjs      the browser's version of engine/host.mjs
  local/network.js    the neural network in the browser, through wllama
  local/closed.js     tries out generated pages in a sealed frame
  wllama/             llama.cpp for browsers, packed: normal build and Safari build
engine/               all the thinking, the same files in the browser and in Node
data/                 encyclopedia, small models (tide.json), network (tide-pro.gguf)
runtime/              (not included) llama-server.exe, for the plain http Wi-Fi mode
share/                (not included) cloudflared.exe, for the public link
training/             everything used to build the data and train the models
tests/                checks to run after a change
```

**The one trick to know:** the engine never touches the machine directly. Files, processes and web requests all go through `engine/host.mjs`. In a browser the server answers a request for `/engine/host.mjs` with `app/local/host.mjs`, which has the same names. Anything new that needs the machine must be added to both.

**Events.** `tide()` and `pro()` are async generators. They yield:
`step` (a line for the thinking panel), `reason` (the network's own thinking), `text` (part of the answer), `reset` (throw away the text so far) and `sources`. The worker or the server adds `done` and `error`.

### On each device

1. The first visit shows the loading screen and brings 83 MB: the encyclopedia and the small models.
2. The network (246 MB, plus a 3 or 5 MB engine) comes by itself on `localhost`. Elsewhere it takes one tap on **Add the neural network**, so nobody's mobile data is used by surprise.
3. Files are kept in the browser's private storage (OPFS, folder `tide`). A download that is cut off goes on where it stopped: `x-version` and `x-size` headers, `*.part.json` markers.
4. wllama uses several processor threads only on an isolated page, so the server sends the COOP, COEP and CORP headers. These need https or `localhost`.
5. Over plain http on Wi-Fi, browsers switch all of this off. Only there does the server run the network itself, through `/api/chat`.
6. Safari lacks two newer features (JSPI and relaxed SIMD), so wllama picks its compatibility build. It is about four times slower.

A public link is `https://HOST/open/SECRET`. It sets a cookie, and everything else answers 403. Visitors can't use `/api/chat`, because Tide runs on their device. They can use `/api/open`, which fetches public web pages their browser may not open itself. It refuses private network addresses and limits how many pages are opened.

### How Tide Pro answers a question

One way for every ordinary question (`reason` in `engine/proof.mjs`, called from `engine/pro.mjs`):

1. The network says what it would answer from memory.
2. `notes()` finds the sentences that fit the question best, and the network answers again with them in front of it.
3. `prove()` looks in the encyclopedia for a sentence that holds both what was asked and what was answered.
4. The better proven answer wins. Memory gets a small head start (0.1). The proof is quoted under the answer.
5. Below the needed proof (0.2 at Auto and Minimum, 0.4 deeper) it falls back to the older research in `depth.mjs` and `research.mjs`, which can use the web.

Follow-ups ("when was she born") are resolved in `research.mjs`: `resolve()` finds who or what is meant, and `named()` puts that name into the question.

These come before that path: danger (fixed advice on getting help), reshaping text, exact sums, live facts such as weather and time, pasted links, making or changing something, comparisons, small talk.

### How plain Tide answers

It has no network to propose an answer, so `research.mjs` plans searches, scores every sentence with the trained models in `brain.mjs`, and picks the best. This still contains written rules (`understand.mjs`, `rank.mjs`, `agree.mjs`). They stay for now because the same test without them scored lower. The direction is to need fewer of them, not more.

### Search depth

Minimum, Medium, High, Extra and Max, plus Auto (the default). Auto picks a level and goes deeper when the answer is weak. At Minimum nothing leaves the device unless someone pastes an address. Web search uses public services that need no key: Mwmbl, Wikipedia, Wikidata, DuckDuckGo's instant answers, Stack Exchange and some specialist sites. `agree.mjs` gives each site one vote and stops when sites agree.

### How apps, games and sites are made

`maker.mjs` turns the request into a plan (who you play, how you move, what to collect or avoid, which tools an app needs). It then writes the page part by part from building blocks:

- `maker-games.mjs`: arcade games, by movement, world, goals and rules
- `maker-classics.mjs`: games with strict rules, such as chess, sudoku and blackjack
- `maker-apps.mjs`: lists, calculators, timers, choosers, quizzes, text tools
- `maker-sites.mjs`: websites
- `maker-look.mjs`: colours, type and scenery for the subject, with contrast checked

The blocks are code written in advance. The network supplies names, headlines and wording. Be honest about this: it is a generator with a small network inside, not a network writing whole games. When nothing fits, the network writes the page itself (`write.mjs`), and that result is much plainer.

Each page is then used in a closed place with no files and no internet: clicked, typed into, timers run. `change.mjs` changes a finished page by finding the lines involved, having the network write several versions, trying each, and keeping one that does what was asked. If none does, the page stays as it was.

## The data

**Encyclopedia:** Simple English Wikipedia, dump of 2 December 2026, 285,107 articles, in three files made by `training/pack_index.mjs`:

- `start.bin` (12 MB, gzip): titles, other names and the word list. Read once.
- `words.bin` (22 MB): for each word stem, which articles hold it.
- `text.bin` (49 MB): the articles, in deflate blocks. Only the blocks needed are read.

**`tide.json`:** the intent model (chat, code, knowledge, math) and the sentence ranker. Small linear models trained from zero in under a minute. `engine/reader-model.mjs` is a tiny network that picks sentences for Tide Pro, trained on questions made from the encyclopedia itself.

**`tide-pro.gguf`:** the network. Granite 4.0 350M, fine-tuned on this laptop's processor with LoRA (rank 24, the first 6 layers left alone) in several rounds, then shrunk to 5 bits per weight (Q5_K_S) with an importance file. The shipped file is round 4. Prompts use Granite's role markers, and the answer begins with `<think>`. The wording in `engine/prompts.mjs` is shared by training and use, so changing it makes the network worse until it is trained again.

`README.md` lists the training steps in order.

## Tests

Run from the project folder. The browser tests need Google Chrome (set `CHROME` if it is somewhere else). They use a throwaway profile and a server of their own.

```
node tests/browser.mjs                     load, bring the network, ask, close the site, ask again
node tests/browser.mjs 390 800             the same at phone size
node tests/page.mjs                        types and clicks in two tabs
node tests/followups.mjs                   does "she" or "it" find the right topic?
node tests/questions.mjs questions-3.txt   Tide Pro on 60 questions, prints a score
node training/evaluate.mjs tide-pro facts  the older exam
```

`questions.mjs` takes a few minutes. To split it, add a part: `questions-3.txt 1/2` in one window and `2/2` in another. Don't run more than two at once on a laptop.

All three question lists have been used during development, so they show whether something broke. To judge an improvement fairly, write new questions first.

## Where it stands (26 December 2026)

Measured:

- Tide Pro on 60 questions that were new at the time: **52 right**, up from 40 with the older way.
- Follow-up questions: 8 of 12 right.
- On the laptop in Chrome: chat about half a second, a proven answer about 2 to 5 seconds.
- Tide itself is 356 MB, or 412 MB with `cloudflared.exe`. A device keeps about 340 to 347 MB.

Known weak spots:

- "Why" questions. "Why is the sky blue" is answered with the colour called sky blue.
- A sentence can look like proof and not be. "Who invented the telescope" gave the Gregorian telescope's inventor.
- Plain Tide on questions about a place, such as "the tallest building in Tokyo", can pick the wrong list.
- Follow-ups after a "why" question can lock on to the wrong topic.
- The network is small. It gives up on bigger changes to a page.
- Never tried on a real phone. The Safari build was only tested in a Chrome made to look like Safari.
- Safari may delete a site's files after about a week without a visit.
- A public link lasts only while its window is open, and a new link is a new address, so devices download again.

Tried and dropped:

- Letting only a trained sentence chooser answer: 62 of 120 right, against 90 of 120 for the written rules. Proposing an answer and then proving it is what worked.
- Rules for questions about places: 8 of 16 right.
- SQLite for the encyclopedia. The three plain files read the same way in a browser and in Node.
