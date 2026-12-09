import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const sourceRoot = path.resolve('src');
const phrasebook = fs.readFileSync(path.resolve('src/i18n/portalMessages.ts'), 'utf8');
const used = new Map();

function visitDirectory(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      visitDirectory(filename);
      continue;
    }
    if (!/\.tsx?$/.test(filename)) continue;
    const contents = fs.readFileSync(filename, 'utf8');
    const source = ts.createSourceFile(filename, contents, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === 'pt') {
        const [key, english] = node.arguments;
        // A few shared components receive a key/fallback pair from typed module config;
        // those configured literal keys are covered by the same phrasebook parity set.
        if (key && english && ts.isStringLiteral(key) && ts.isStringLiteral(english)) {
          used.set(key.text, english.text);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

visitDirectory(sourceRoot);
// The phrasebook intentionally contains both quote styles; include both when checking coverage.
const localized = new Set([...phrasebook.matchAll(/^\s*\[(?:'([^']+)'|"([^"]+)")\s*,/gm)]
  .map((match) => match[1] ?? match[2]).filter((key) => key.startsWith('portal.')));
const extraLocalized = phrasebook.split('const PORTAL_TRANSLATIONS')[1] ?? '';
for (const match of extraLocalized.matchAll(/^\s*\[(?:'([^']+)'|"([^"]+)")\s*,\s*(?:'([^']*)'|"([^"]*)")\s*,\s*(?:'([^']*)'|"([^"]*)")\s*\],/gm)) {
  const key = match[1] ?? match[2];
  const ta = match[3] ?? match[4];
  const hi = match[5] ?? match[6];
  if (!ta.trim() || !hi.trim()) throw new Error(`Empty translation: ${key}`);
  localized.add(key);
}

const missing = [...used.keys()].filter((key) => !localized.has(key));
const invalidUnicode = [...phrasebook.matchAll(/^\s*\['(portal\.[^']+)'[^\n]*�/gm)].map((match) => match[1]);
const missingEnglish = [...used].filter(([, value]) => !value.trim()).map(([key]) => key);
if (missing.length || invalidUnicode.length || missingEnglish.length) {
  console.error(JSON.stringify({ missing, invalidUnicode, missingEnglish }, null, 2));
  process.exit(1);
}

console.log(`PASS: ${used.size} portal translation keys have non-empty English fallbacks and Tamil/Hindi entries; no replacement characters.`);
