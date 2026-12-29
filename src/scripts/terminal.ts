import type { TerminalFile } from '../pages/terminal.json';
import { applyTheme, themeNames } from './theme';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const panel = $('terminal');
const output = $('term-output');
const form = $<HTMLFormElement>('term-form');
const input = $<HTMLInputElement>('term-input');
const promptEl = $('term-prompt');

let cwd = ''; // '' is home; the folders are one level deep
let files: TerminalFile[] = [];
let loading: Promise<void> | undefined;

function load() {
  loading ??= fetch('/terminal.json')
    .then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
    .then(data => { files = data; })
    .catch(err => { loading = undefined; throw err; });
  return loading;
}

// ── OUTPUT ── text only: nothing typed or loaded is ever treated as HTML
function print(text = '', cls = '') {
  const line = document.createElement('div');
  line.className = `term-line ${cls}`;
  for (const part of text.split(/(https?:\/\/[^\s)>\]"'`]+)/)) {
    if (/^https?:\/\//.test(part)) {
      const a = document.createElement('a');
      a.href = a.textContent = part;
      a.target = '_blank';
      a.rel = 'noopener';
      line.append(a);
    } else line.append(part);
  }
  output.append(line);
  return line;
}

const error = (text: string) => print(text, 'term-error');

function printMarkdown(text: string) {
  let code = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('```')) code = !code;
    print(line, !code && /^#{1,6} /.test(line) ? 'term-heading' : '');
  }
}

const promptText = () => `user@portfolio:~${cwd && `/${cwd}`}$`;

// ── FILES ──
const folders = () => [...new Set(files.map(f => f.path.split('/')[0]))];
const inFolder = (dir: string) => files.filter(f => f.path.startsWith(`${dir}/`));
const fileName = (f: TerminalFile) => f.path.split('/')[1];
const baseName = (f: TerminalFile) => fileName(f).replace(/\.md$/, '');

/** 'blog', '../blog/', '~/blog/posts.md' -> a path from home. '' is home. */
function resolve(arg: string) {
  const parts = /^[~/]/.test(arg) || !cwd ? [] : [cwd];
  for (const part of arg.replace(/^~/, '').split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/').toLowerCase();
}

/** An exact path, or a file name that works from any folder. */
function findFile(arg: string) {
  const path = resolve(arg).replace(/\.md$/, '');
  const name = arg.toLowerCase().replace(/\.md$/, '');
  return files.find(f => f.path.toLowerCase() === `${path}.md`)
    ?? files.find(f => baseName(f).toLowerCase() === name);
}

/** Also accepts part of a name, for `open`. */
function findLoose(arg: string) {
  const name = arg.toLowerCase().replace(/\.md$/, '');
  const dir = resolve(arg);
  return (folders().includes(dir) ? inFolder(dir)[0] : undefined)
    ?? findFile(arg)
    ?? files.find(f => baseName(f).toLowerCase().startsWith(name))
    ?? files.find(f => baseName(f).toLowerCase().includes(name));
}

// ── COMMANDS ──
interface Command { help?: string; run: (args: string[]) => void }

const commands: Record<string, Command> = {
  help: {
    help: 'show this list',
    run() {
      for (const [name, c] of Object.entries(commands)) if (c.help) print(`  ${name.padEnd(10)}${c.help}`);
      print();
      print('Tab completes, ↑ and ↓ go through earlier commands.', 'term-dim');
    },
  },
  ls: {
    help: 'list files, e.g. ls projects',
    run(args) {
      const flags = args.filter(a => a.startsWith('-')).join('');
      const arg = args.find(a => !a.startsWith('-')) ?? '';
      const dir = arg ? resolve(arg) : cwd;
      if (dir && !folders().includes(dir)) {
        const file = findFile(arg);
        return file ? void print(fileName(file)) : void error(`ls: ${arg}: No such file or directory`);
      }
      const entries = dir
        ? inFolder(dir).map(f => ({ name: fileName(f), size: f.text.length, folder: false }))
        : folders().map(name => ({ name: `${name}/`, size: 4096, folder: true }));
      if (flags.includes('a') && !dir) entries.push({ name: '.secrets', size: 42, folder: false });
      if (flags.includes('l')) {
        for (const e of entries) print(`${e.folder ? 'drwxr-xr-x' : '-rw-r--r--'}  james  ${String(e.size).padStart(6)}  ${e.name}`, e.folder ? 'term-folder' : '');
      } else print(entries.map(e => e.name).join('   '), dir ? '' : 'term-folder');
    },
  },
  cd: {
    help: 'change folder, e.g. cd blog',
    run([arg = '~']) {
      const dir = resolve(arg);
      if (dir && !folders().includes(dir)) {
        return void error(`cd: ${arg}: ${files.some(f => f.path.toLowerCase() === dir) ? 'Not a directory' : 'No such file or directory'}`);
      }
      cwd = dir;
      promptEl.textContent = promptText();
    },
  },
  cat: {
    help: 'read a file here, e.g. cat work.md',
    run(args) {
      if (!args.length) return void error('cat: which file? Try: cat me.md');
      for (const arg of args) {
        if (/^(~\/)?\.secrets$/.test(arg)) { print("Nice try. The real secret is Harbor's HEIC bug: cat meet-harbor.md"); continue; }
        const file = findFile(arg);
        if (file) printMarkdown(file.text);
        else if (folders().includes(resolve(arg))) error(`cat: ${arg}: Is a directory. Try: ls ${arg}`);
        else {
          const close = findLoose(arg);
          error(`cat: ${arg}: No such file or directory${close ? `. Did you mean ${fileName(close)}?` : ''}`);
        }
      }
    },
  },
  open: {
    help: 'open a page, post or project, e.g. open harbor',
    run([arg]) {
      if (!arg) return void error('open: what? Try: open projects');
      const file = findLoose(arg);
      if (!file) return void error(`open: ${arg}: nothing by that name. Try: ls`);
      print(`Opening ${file.open.startsWith('/') ? file.path : file.open}`);
      if (file.open.startsWith('/')) location.href = file.open;
      else window.open(file.open, '_blank', 'noopener');
    },
  },
  theme: {
    help: 'show or change the theme, e.g. theme matrix',
    run([arg]) {
      const names = Object.keys(themeNames);
      if (!arg) {
        for (const n of names) print(`${n === document.documentElement.dataset.theme ? '▶' : ' '} ${n.padEnd(13)}${themeNames[n]}`);
        return;
      }
      const name = names.find(n => n.startsWith(arg.toLowerCase()));
      if (!name) return void error(`theme: ${arg}: not a theme. Try: ${names.join(', ')}`);
      applyTheme(name);
      print(`Theme: ${themeNames[name]}`);
    },
  },
  neofetch: {
    help: 'about this machine',
    run() {
      const art = ['   ___ ____ ', '  |_  |  _ \\', '    | | |_) |', '/\\__/ |  _ < ', '\\____/|_| \\_\\'];
      const info = ['user@portfolio', 'OS: Astro, static HTML', 'Host: GitHub Pages', `Theme: ${themeNames[document.documentElement.dataset.theme ?? ''] ?? ''}`, `Files: ${files.length}`];
      art.forEach((line, i) => print(`${line.padEnd(16)}${info[i]}`, i ? '' : 'term-heading'));
    },
  },
  history: { help: 'earlier commands', run() { history.forEach((h, i) => print(`${String(i + 1).padStart(4)}  ${h}`)); } },
  clear:   { help: 'clear the screen', run() { output.replaceChildren(); } },
  exit:    { help: 'back to the files', run() { show(false); } },

  // Not in help
  pwd:    { run() { print(`/home/user${cwd && `/${cwd}`}`); } },
  whoami: { run() { print('user. If you were looking for James: cat me.md'); } },
  echo:   { run(args) { print(args.join(' ')); } },
  date:   { run() { print(new Date().toString()); } },
  sudo:   { run() { error('user is not in the sudoers file. This incident will be reported.'); } },
  rm:     { run() { error('rm: permission denied. This portfolio took ages.'); } },
  vim:    { run() { print("You'd never get out. Try: cat"); } },
};
Object.assign(commands, { vi: commands.vim, nano: commands.vim, emacs: commands.vim, less: commands.cat, dir: commands.ls, cls: commands.clear });

// ── RUNNING A COMMAND ──
const history: string[] = (() => {
  try { return JSON.parse(sessionStorage.getItem('term-history') ?? '[]'); } catch { return []; }
})();
let historyAt = history.length;

async function run(text: string) {
  const line = print('', 'term-command');
  const prompt = document.createElement('span');
  prompt.className = 'term-prompt';
  prompt.textContent = promptText();
  line.append(prompt, ` ${text}`);

  const [name = '', ...args] = text.trim().split(/\s+/);
  if (name) {
    if (history.at(-1) !== text.trim()) history.push(text.trim());
    sessionStorage.setItem('term-history', JSON.stringify(history.slice(-50)));
    try {
      await load();
      const command = Object.hasOwn(commands, name.toLowerCase()) ? commands[name.toLowerCase()] : undefined;
      if (command) command.run(args);
      else error(`${name}: command not found. Try: help`);
    } catch {
      error("Couldn't load the files. Check your connection and try again.");
    }
  }
  historyAt = history.length;

  // Long output starts at the top of the screen, short output leaves the prompt in view
  panel.scrollTop = panel.scrollHeight;
  if (line.isConnected && line.offsetTop < panel.scrollTop) panel.scrollTop = line.offsetTop - 12;
}

// ── TAB COMPLETION ──
function complete() {
  const words = input.value.trimStart().split(/\s+/);
  const word = words.at(-1)!.toLowerCase();
  let options: string[];
  if (words.length === 1) options = Object.keys(commands).filter(c => commands[c].help);
  else if (words[0] === 'theme') options = Object.keys(themeNames);
  else if (words[0] === 'cd') options = folders().map(f => `${f}/`);
  else if (word.includes('/')) options = files.map(f => f.path);
  else options = [...folders().map(f => `${f}/`), ...[...files].sort((a, b) => Number(b.path.startsWith(`${cwd}/`)) - Number(a.path.startsWith(`${cwd}/`))).map(fileName)];
  const matches = options.filter(o => o.toLowerCase().startsWith(word));
  if (!matches.length) return;

  let common = matches[0];
  for (const m of matches) while (!m.startsWith(common)) common = common.slice(0, -1);
  if (matches.length > 1 && common.toLowerCase() === word) {
    print(matches.join('   '), 'term-dim');
    panel.scrollTop = panel.scrollHeight;
  }
  words[words.length - 1] = common + (matches.length === 1 && !common.endsWith('/') ? ' ' : '');
  input.value = words.join(' ');
}

// ── KEYS AND CLICKS ──
form.addEventListener('submit', e => {
  e.preventDefault();
  const text = input.value;
  input.value = '';
  run(text);
});

input.addEventListener('keydown', async e => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    historyAt = Math.min(history.length, Math.max(0, historyAt + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[historyAt] ?? '';
  } else if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) {
    // With nothing typed, Tab moves on as usual, so the keyboard is never trapped here
    e.preventDefault();
    await load().then(complete, () => {});
  } else if (e.ctrlKey && e.key === 'l') {
    e.preventDefault();
    commands.clear.run([]);
  } else if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd && !getSelection()?.toString()) {
    print(`${promptText()} ${input.value}^C`);
    input.value = '';
  }
});

// Clicking anywhere types, unless it selects text or follows a link
panel.addEventListener('click', e => {
  const target = e.target as HTMLElement;
  const suggestion = target.closest<HTMLElement>('[data-run]');
  if (suggestion) run(suggestion.dataset.run!);
  else if (!target.closest('a') && !getSelection()?.toString()) input.focus({ preventScroll: true });
});

// ── TABS ──
const status = $('status-file');
const fileStatus = status.textContent;

function show(open: boolean) {
  document.querySelector('.window')!.classList.toggle('terminal-open', open);
  $('tab-files').setAttribute('aria-pressed', String(!open));
  $('tab-terminal').setAttribute('aria-pressed', String(open));
  $('mobile-terminal-btn').setAttribute('aria-pressed', String(open));
  status.textContent = open ? 'bash — Terminal' : fileStatus;
  if (!open) return;
  load().catch(() => {}); // reported when a command needs it
  // On a phone this would open the keyboard over the suggestions
  if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
}

$('tab-files').addEventListener('click', () => show(false));
$('tab-terminal').addEventListener('click', () => show(true));
$('mobile-terminal-btn').addEventListener('click', e =>
  show((e.currentTarget as HTMLElement).getAttribute('aria-pressed') !== 'true'));
