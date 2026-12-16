// Room blueprints. Every coordinate is in the 1280 x 800 museum canvas.
// Solid "obstacles" both stop footsteps and interrupt lantern sight-lines.
// "hides" are velvet drape alcoves: stand close and press E to vanish into them.

export const LEVELS = [
  {
    id: 'vestibule',
    roman: 'I',
    name: 'The Vestibule of Seconds',
    tagline: 'Where every second is kept under glass.',
    briefing: 'Three escapement keys have slipped from the Master Orrery. Recover them and slip through the moon gate at the east wall. The Lantern Warden walks a slow ring around the armillary; the eastern sentinel never blinks, but it only faces the room.',
    parTime: 105,
    echoes: 4,
    floorSeed: 41,
    room: { x: 40, y: 104, w: 1200, h: 664 },
    spawn: { x: 128, y: 708 },
    exit: { x: 1171, y: 380, w: 49, h: 80, side: 'east' },
    obstacles: [
      { id: 'clocks', x: 196, y: 168, w: 150, h: 58, style: 'cabinet', exhibit: 'clocks' },
      { id: 'north-screen', x: 580, y: 126, w: 40, h: 94, style: 'wall', exhibit: 'chevron' },
      { id: 'orrery-case', x: 806, y: 168, w: 158, h: 60, style: 'cabinet', exhibit: 'orrery' },
      { id: 'armillary', x: 538, y: 350, w: 204, h: 104, style: 'plinth', exhibit: 'armillary' },
      { id: 'moths', x: 244, y: 678, w: 148, h: 58, style: 'cabinet', exhibit: 'moths' },
      { id: 'hourglasses', x: 854, y: 676, w: 154, h: 58, style: 'cabinet', exhibit: 'hourglass' },
      { id: 'globe', x: 592, y: 688, w: 82, h: 44, style: 'plinth', exhibit: 'globe' },
    ],
    hides: [
      { id: 'drape-west', x: 86, y: 286, w: 64, h: 80, label: 'Owl velvet drape' },
      { id: 'drape-north', x: 478, y: 130, w: 68, h: 46, label: 'Embroidered screen' },
      { id: 'drape-east', x: 1088, y: 650, w: 68, h: 54, label: 'Warden’s cloak stand' },
    ],
    keys: [
      { id: 'ruby', x: 136, y: 466, name: 'Ruby Escapement' },
      { id: 'cobalt', x: 712, y: 312, name: 'Cobalt Escapement' },
      { id: 'amber', x: 1096, y: 596, name: 'Amber Escapement' },
    ],
    seals: [
      { id: 'seal-nw', x: 108, y: 148 },
      { id: 'seal-south', x: 538, y: 712 },
      { id: 'seal-se', x: 1194, y: 708 },
    ],
    levers: [],
    rugs: [
      { x: 506, y: 232, w: 268, h: 392, fill: '#321b2c', border: '#a47a4c', accent: '#6e9ba5', motif: 'orrery' },
      { x: 82, y: 414, w: 96, h: 224, fill: '#12313a', border: '#8d7a54', accent: '#c79755', motif: 'diamonds' },
      { x: 1112, y: 334, w: 92, h: 260, fill: '#2b1a28', border: '#9c784c', accent: '#6e9ba5', motif: 'stars' },
    ],
    lamps: [
      { x: 142, y: 580, radius: 185, rgb: [255, 184, 104], strength: 0.105 },
      { x: 300, y: 318, radius: 235, rgb: [255, 185, 102], strength: 0.11 },
      { x: 654, y: 292, radius: 245, rgb: [255, 195, 118], strength: 0.1 },
      { x: 964, y: 300, radius: 215, rgb: [255, 178, 96], strength: 0.1 },
      { x: 654, y: 588, radius: 250, rgb: [255, 172, 92], strength: 0.075 },
      { x: 1118, y: 564, radius: 205, rgb: [255, 184, 100], strength: 0.09 },
    ],
    guards: [
      {
        id: 'warden',
        name: 'The Lantern Warden',
        x: 372,
        y: 300,
        speed: 68,
        chaseSpeed: 150,
        range: 228,
        halfFov: 0.64,
        sweep: 0.24,
        period: 3.6,
        phase: 0.4,
        waypoints: [
          { x: 372, y: 300 },
          { x: 820, y: 300, wait: 0.35 },
          { x: 864, y: 398, wait: 0.15 },
          { x: 864, y: 606, wait: 0.4 },
          { x: 430, y: 606, wait: 0.35 },
          { x: 264, y: 520, wait: 0.4 },
          { x: 278, y: 368, wait: 0.2 },
        ],
      },
      {
        id: 'east-sentinel',
        name: 'The East Sentinel',
        x: 1048,
        y: 420,
        speed: 0,
        chaseSpeed: 132,
        range: 236,
        halfFov: 0.7,
        sweep: 0.95,
        period: 5.2,
        phase: 0.8,
        waypoints: [{ x: 1048, y: 420, baseAngle: Math.PI, wait: 0 }],
      },
    ],
  },
];

export function getLevel(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}
