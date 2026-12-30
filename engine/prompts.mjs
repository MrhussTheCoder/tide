// Prompt wording shared by training and use, so the network sees the same shapes in both.
export const SYSTEM = 'You are Tide Pro, a small helpful assistant. Think briefly, then answer clearly in Markdown. When sources are given, use only what they say.';
/** Tide answers straight away, without a thinking part. */
export const TIDE_SYSTEM = 'You are Tide, a small fast assistant. Answer directly in Markdown.';

export const factPrompt = (question, evidence) => `${question}\n\nSources:\n${evidence.map((e, i) => `[${i + 1}] ${e.title}: ${e.text.replace(/^- /, '')}`).join('\n')}`;

export const codePrompt = (request, reference) => (reference ? `${request}\n\nReference design:\n\`\`\`html\n${reference}\n\`\`\`` : request);

/** A change to a page the network wrote earlier. It answers with small replacements instead of the whole page. */
export const editPrompt = (request, html) => `${request}\n\nCurrent page:\n\`\`\`html\n${html}\n\`\`\``;

/** Real questions from the encyclopedia, right answer first. The network writes the quiz around them. */
export const quizPrompt = (request, questions) => `${request}\n\nUse these questions:\n${questions.map((q) => `- ${q.q} | ${q.answer} | ${q.options.filter((o) => o !== q.answer).slice(0, 2).join(' | ')}`).join('\n')}`;
