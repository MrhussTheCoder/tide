# Tide

Two small language models that run in your browser, on an ordinary processor, with no graphics card. The same site works on a computer, a tablet and a phone.

| | Tide | Tide Pro |
|---|---|---|
| Facts | Its own trained search and ranking models pick and arrange sentences from sources | The network answers, then Tide looks for proof of that answer in the encyclopedia |
| Apps, games and sites | Put together by the generator, usually in under a second | The same |
| Other code | The network writes it straight away. Two tries | The network plans first, then writes. Three tries |
| Conversation | Written by the network | Written by the network, after thinking |
| Speed | Facts in about a second. Code as fast as it is written | Slower, because it thinks first |

Both share one network of 352 million weights, trained on this computer. There are no ready-made chat replies.

Sums, sorting and counting text are worked out exactly by ordinary code, because a small network gets those wrong. If someone writes that they are in danger, Tide always answers with fixed advice on getting help.

**How apps, games and sites are made.** Tide does not look up the closest finished page. It reads the request into a plan (who you play, how you move, what to collect, avoid or fight, or which tools an app needs), then a generator writes the page part by part and shows the code as it is written:

- The rules, controls, drawing and saving come from building parts in `engine/maker*.mjs`. The parts are ordinary code written in advance. Which ones are used, and how they are set, comes from your request.
- Colours, type, layout and scenery are worked out for the subject, so the same request looks different each time. Text colours are checked to be readable.
- The network writes the words: names, headlines, website text, quotes and excuses. Quiz questions and flashcards come from the encyclopedia. Website text is a draft, so check it.
- Boards with strict rules (chess, checkers, sudoku, blackjack, connect four, minesweeper, 2048) have their rules built in.

When a request fits none of the parts, the network writes the whole page itself. That takes up to a minute, and the result is much plainer and more often wrong.

**Testing the code.** Each page is opened in a closed-off test process that clicks its buttons, types in its boxes and lets its timers run. If the script breaks, the network writes it again, and if it still fails Tide tells you what is wrong. The test finds broken scripts. It can't tell whether a game is fun or a formula is the one you meant.

**How Tide Pro answers a question.** Every question goes the same way, with no rules for kinds of questions:

1. The network says what it would answer from memory.
2. Tide reads the sentences that fit the question best, and the network answers again with those in front of it.
3. Tide looks through the encyclopedia for proof of each answer: a sentence that holds both what was asked and what was answered.
4. The better proven answer wins, and the sentence that proves it is shown below it. With too little proof, Tide digs further, on the web when the search depth allows it.

On 60 new questions this got 52 right. The way before it got 40. It can still be wrong with a sentence that only seems to prove it, so read the quote. Questions about things that change (news, prices, who leads what now) still go through the older web search below.

**Tide, the plain model,** has no network to propose answers, so it still picks sentences with written rules. The same test without those rules got fewer right, so they stay for now.

**Changing a page.** Tide has no list of ready-made add-ons. For "beep when I lose" or "count my wins" it:

1. Opens the page in a closed process and uses it: types, presses the buttons, plays the game.
2. Works out which lines are about the moment you named.
3. Has the network write a few new lines at that place, several ways.
4. Uses the page again with each version and checks that what you asked for happened, at the right moment.

It keeps the best version that passes. If none does, it says so and leaves your page as it was. For sound in a code such as Morse, it reads which signs the page shows and looks up what they mean in the encyclopedia.

Colours, sizes, names and other looks change only the part you name, and the result is checked too. "Add opening hours" writes one new section. A change takes from under a second to about 35 seconds. The network is small, so expect it to give up on bigger requests, such as adding lives to a game or a pause key.

## Results

| Test | Result |
|---|---|
| Tide Pro on 60 questions that were new at the time | 52 right |
| The same 60 with the older method (written rules) | 40 right |
| Follow-up questions ("when was she born") | 8 of 12 right |

The 60 questions are in `tests/questions-3.txt`. They were used in later work, so a fair new measurement needs new questions. All of it ran on one laptop without a graphics card.

**Known limits.** "Why" questions often fail: "why is the sky blue" is answered with the colour called sky blue. A sentence can look like proof and not be. It has never been tried on a real phone. More are listed in `docs/how-it-works.md`.

## What was built and what was reused

- The network is **not trained from scratch**. It is IBM's Granite 4.0 350M (Apache 2.0), fine-tuned on a laptop processor and shrunk to 246 MB.
- The small search and ranking models were trained from zero on Simple English Wikipedia.
- llama.cpp and wllama run the network.
- Looking at how Oxygen (Project 236) works gave ideas. None of its code or data is here.

## Start

**The network is a separate download.** It is too big for a normal GitHub file. Get `tide-pro.gguf` (246 MB) from this repository's Releases page and put it in `data/`. Its SHA-256 is `c24d1f357df41ef82a0cc26bbda4b7b6a506cfc8454e8c911f518ef813d60b48`.

On a Mac or Linux, which has not been tried, run `node server.mjs`.

Double-click **Start Tide.cmd**. It needs [Node.js 24](https://nodejs.org) or newer and opens http://localhost:4173.

**On other devices.** It is the same site everywhere, and Tide runs in the browser that opened it.

- **Share Tide.cmd** opens a temporary public link with a secret in it, through Cloudflare. Anyone who has the whole link can open Tide and copy its files, the network included. The link changes each time you start it, and closing the window closes it.
- The first time, the loading screen brings 83 MB onto the device. **Add the neural network** brings about 250 MB more, for Tide Pro, conversation and writing code. On the computer Tide is installed on, that happens by itself. A download that is cut off goes on where it stopped.
- After that Tide opens at that same address with no internet and with the computer off. Only web searches need a connection. A new link is a new address, so there the files have to be brought in again.
- **Start Tide on Wi-Fi.cmd** works on the same Wi-Fi without a public link. Browsers switch off what Tide needs on plain http addresses, so there the computer does the work and has to stay on.

Tide's network runs in browsers with [wllama](https://github.com/ngxson/wllama), which is llama.cpp made for browsers. Safari lacks two newer features that build needs, so Safari and iPhones get wllama's compatibility build instead, which is several times slower. Tide picks the right one by itself, and a device only downloads the one it needs (3 or 5 MB).

Games begin with a tap or any key. Pages in the preview can save: best scores and list items are kept in the browser that made them, so each device has its own.

## Search depth

**Auto** is the default. It reads the question, picks one of the levels below, and goes one or two levels deeper when the answer it finds is weak. The thinking panel shows what it picked and why.

| Level | What it does |
|---|---|
| Minimum | One encyclopedia search |
| Medium | Several encyclopedia searches, then other websites when the encyclopedia is not enough |
| High | Always reads other websites too, up to two rounds |
| Extra | Up to three web rounds, then compares dates and numbers |
| Max | Up to four web rounds, reading more pages |

Each depth has a time limit for the web (10 seconds at Medium, 36 at Max). When it runs out, Tide answers with what it has read so far. Tide Pro also compares its own wording with its sources, and falls back to their sentences, or tells you, when the two don't match.

### How a web search works

1. Tide works out what would count as an answer: a length, a price, a date, a name, a yes or no, or a reason.
2. It searches in several wordings at once and ranks the pages by how well they cover the rarest words of your question.
3. It reads the best pages and pulls out every answer of that kind. Each site gets one vote.
4. When two sites agree, it stops. When they don't, the thinking panel says what is missing and it searches again with other words, some of them learned from the first pages.
5. The answer names the sites that agree. If only one site says it, or the sites differ, it tells you that.

A question with two parts ("who wrote it and when was it published") is answered one part at a time.

Tide also goes online at any level if you type a web address or write "search the web". Web searches send your question's key words to Mwmbl (an open, non-profit search engine), Wikipedia, Wikidata, DuckDuckGo's instant answers, Stack Exchange and, for some subjects, MedlinePlus, Europe PMC, iFixit, Hacker News search, Wikivoyage, Wikibooks and MDN. These are free services with limits. When one asks for a pause, Tide waits and says that it could not reach it. It then opens the best pages it found.

Some questions go straight to one service, at any level except Minimum: weather and the time in a place (Open-Meteo), word meanings (Wiktionary), headlines (Wikipedia) and exchange rates (Frankfurter). Only the place, word or currency is sent. None of these services needs an account. At Minimum nothing leaves the device unless you type an address. Auto goes online when it judges a question needs it, so choose Minimum if you want to stay offline.

## The thinking panel

Every line is something that happened: the queries used, the articles read and their scores, gaps, and source checks. For Tide Pro, the text under "Reasoning" is written by the network before its answer.

## Folders

- `app/` the interface, what runs Tide in a browser (`local/`), and wllama
- `engine/` search, ranking, the writer, the generator (`maker*.mjs`), the page tester, the network's runner
- `share/` not included. Share Tide.cmd needs [cloudflared](https://github.com/cloudflare/cloudflared) here, as `cloudflared.exe`
- `data/` the encyclopedia (`encyclopedia/`), the search and ranking models, and the network's weights once you add them
- `runtime/` not included. The plain Wi-Fi mode needs `llama-server.exe` from [llama.cpp](https://github.com/ggml-org/llama.cpp) here
- `training/` everything used to build and train them
- `tests/` checks to run after a change
- `docs/how-it-works.md` how the parts fit together, results, weak spots and what was tried and dropped

## Train again

1. `extract_wiki.py` and `pack_wiki.mjs` turn a Wikipedia dump into `encyclopedia.db`
2. `prepare_data.py` filters the open code and chat datasets
3. `pack_index.mjs` packs `encyclopedia.db` into the three files Tide reads. `train_tide.mjs` trains the search and ranking models from zero, in under a minute. `make_questions.mjs` and `train_reader.mjs` teach Tide Pro which sentences fit a question, from questions made out of the encyclopedia
4. `build_sft.mjs` and `build_topup.mjs` write the lessons on answering from sources
5. `build_code.mjs` writes the lessons on Python, JavaScript and conversation
6. `build_pages.mjs` writes the lessons on web pages and on changing them, from the programs in `apps.txt`, the site ideas in `ideas.txt` and the short answers in `snippets.txt`
7. `build_self.mjs` writes the lessons on answering truthfully about Tide itself
8. `build_practice.mjs` writes extra Python and JavaScript practice from the open datasets, mixed with earlier lessons so nothing is forgotten
9. `train_pro.py` trains the network on them. It saves every ten minutes and continues where it stopped
10. `calibrate.mjs` writes the text that llama.cpp's `llama-imatrix` uses to find which weights matter most, so `llama-quantize` can shrink the network with less damage
11. `evaluate.mjs` gives both models the same exam

## Tide Pro Beta, from scratch

Planned, not built. It would reuse steps 1, 2, 4, 6 and 9 with its own tokenizer and new random weights in place of the starting model.

## Licence

Tide's own code is under the MIT licence (`LICENSE`). The encyclopedia is CC BY-SA 4.0 and the network is Apache 2.0. See `LICENSES.md` for all the open data and tools.
