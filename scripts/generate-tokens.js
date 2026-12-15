import {readFileSync, writeFileSync} from 'node:fs';

const source = new URL('../design/tokens.json', import.meta.url);
const output = new URL('../styles/tokens.css', import.meta.url);
const tokens = JSON.parse(readFileSync(source, 'utf8'));
const aliases = /^\{([^.]+)\.([^}]+)\}$/;

const lines = Object.values(tokens).flatMap(group =>
  Object.entries(group).filter(([name]) => !name.startsWith('$')).map(([name, token]) => {
    const value = token.$value;
    const css = Array.isArray(value)
      ? value.map(font => ['serif', 'sans-serif', 'system-ui'].includes(font) ? font : JSON.stringify(font)).join(', ')
      : String(value).replace(aliases, (_, groupName, key) => {
        if (!tokens[groupName]?.[key]) throw new Error(`Unknown alias: ${value}`);
        return `var(--${key})`;
      });
    return `  --${name}: ${css};`;
  })
);

const css = `/* Generated from design/tokens.json. */\n:root {\n${lines.join('\n')}\n}\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== css) throw new Error('Run npm run tokens to update styles/tokens.css');
} else {
  writeFileSync(output, css);
}
