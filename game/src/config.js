// Shared constants for THE QUIET ORRERY.
export const VIEW = Object.freeze({ w: 1280, h: 800 });
export const HUD_H = 96;
export const SAVE_KEY = 'quiet-orrery.save.v1';

export const PALETTE = Object.freeze({
  ink: '#050912',
  midnight: '#0b1424',
  navy: '#122036',
  slate: '#1d3148',
  brass: '#d6aa62',
  gold: '#f4cb7c',
  brassDark: '#7b582f',
  parchment: '#f4e8d0',
  muted: '#9daebd',
  teal: '#6fe7d2',
  tealDeep: '#1e807d',
  amber: '#ffc368',
  orange: '#ff9a58',
  coral: '#ff695f',
  crimson: '#b73745',
  velvet: '#5d1f35',
});

export const FONTS = Object.freeze({
  display: 'Georgia, "Times New Roman", serif',
  body: 'Georgia, "Times New Roman", serif',
  mono: '"Cascadia Mono", "Consolas", "Courier New", monospace',
});

export const GRADE_COPY = Object.freeze({
  unseen: 'UNSEEN — no warden raised the alarm',
  swift: 'SWIFT — finish within par time',
  stargazer: 'STARGAZER — recover all three star seals',
});
