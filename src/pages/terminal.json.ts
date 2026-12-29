// The files that the terminal can list, read and open. Loaded when it is first used.
import { intro, skills, currently } from '../data/about';
import { jobs, education, certifications } from '../data/experience';
import { projects } from '../data/projects';
import { links } from '../data/contact';
import music from '../data/music.json';

export interface TerminalFile {
  path: string;
  text: string;
  open: string; // where `open` goes
}

const list = (items: string[]) => items.map(i => `- ${i}`).join('\n');
const ranked = (items: { name: string; artist?: string; playcount: number }[]) =>
  items.slice(0, 10).map((t, i) =>
    `${String(i + 1).padStart(2)}. ${t.name}${t.artist ? ` — ${t.artist}` : ''} (${t.playcount.toLocaleString('en-CA')})`
  ).join('\n');

const posts = Object.entries(
  import.meta.glob<string>('../content/blog/*.md', { eager: true, query: '?raw', import: 'default' })
).map(([path, raw]) => {
  const slug = path.split('/').pop()!.replace('.md', '');
  const [, head, body] = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/)!;
  const field = (name: string) => head.match(new RegExp(`^${name}:\\s*"(.*)"\\s*$`, 'm'))?.[1] ?? '';
  // Some posts start with their own heading
  const text = body.trim().replace(/^# .*\n?/, '').trim();
  return { slug, title: field('title'), date: field('date'), excerpt: field('excerpt'), text };
}).sort((a, b) => b.date.localeCompare(a.date));

const files: TerminalFile[] = [
  {
    path: 'about/me.md',
    open: '/',
    text: [
      '# James Runtas', ...intro,
      ...Object.entries(skills).map(([name, items]) => `## ${name}\n${items.join(', ')}`),
      `## Currently\n${list(currently)}`,
    ].join('\n\n'),
  },
  {
    path: 'music/music.md',
    open: '/music',
    text: [
      '# Music', `${music.scrobbles.toLocaleString('en-CA')} scrobbles as of ${music.generatedAt.slice(0, 10)}`,
      `## Top tracks\n${ranked(music.topTracks)}`,
      `## Top albums\n${ranked(music.topAlbums)}`,
      `## Top artists\n${ranked(music.topArtists)}`,
    ].join('\n\n'),
  },
  {
    path: 'projects/projects.md',
    open: '/projects',
    text: ['# Projects', projects.map(p => `${`${p.slug}.md`.padEnd(22)}${p.name}`).join('\n')].join('\n\n'),
  },
  ...projects.map(p => ({
    path: `projects/${p.slug}.md`,
    open: p.repo || p.demo || p.pdf || '/projects',
    text: [
      `# ${p.name}`, p.desc, `Tags: ${p.tags.join(', ')}`,
      [['GitHub', p.repo], ['Demo', p.demo], ['Report', p.pdf]].filter(([, url]) => url).map(([name, url]) => `${name}: ${url}`).join('\n'),
    ].filter(Boolean).join('\n\n'),
  })),
  {
    path: 'experience/work.md',
    open: '/experience',
    text: [
      '# Work', ...jobs.map(j => `## ${j.role}\n${j.company} | ${j.date}\n\n${list(j.bullets)}`),
      `## Education\n${education.map(e => `${e.degree}\n${e.school} | ${e.date}`).join('\n\n')}`,
      `## Certifications\n${certifications.map(c => `${c.year}  ${c.name}`).join('\n')}`,
    ].join('\n\n'),
  },
  {
    path: 'blog/posts.md',
    open: '/blog',
    text: ['# Blog', ...posts.map(p => `${p.date}  ${p.title}\n            ${p.slug}.md`)].join('\n\n'),
  },
  ...posts.map(p => ({
    path: `blog/${p.slug}.md`,
    open: `/blog/${p.slug}`,
    text: `# ${p.title}\n${p.date}\n\n${p.text}`,
  })),
  {
    path: 'contact/contact.md',
    open: '/contact',
    text: ['# Contact', links.map(l => `${l.label.padEnd(10)}${l.href?.startsWith('http') ? l.href : l.value}`).join('\n')].join('\n\n'),
  },
];

export const GET = () => Response.json(files);
