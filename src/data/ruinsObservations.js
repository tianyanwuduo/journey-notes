const observation = (id, captionKey, x, z, radius, name, location, note) => Object.freeze({
  kind: 'observation', id, stationId: 'magic_ruins', captionKey,
  position: Object.freeze({ x, y: 0, z }), radius,
  name, location, note, requiresObservation: true,
});

export const RUINS_CRYSTAL = observation(
  'observation-ruins-crystal', 'ruinsCrystal', -4.68, 7.72, 2.25,
  { zh: '白水晶里的火光', en: 'Firelight in White Crystal' },
  { zh: '魔法遗迹入口左侧，金色火把柱旁', en: 'Left of the entrance to the Magic Ruins, beside the golden brazier' },
  {
    zh: '我用斗篷挡住火光，晶尖上的金色就消失了。可水晶深处那一点白光，还是一明一暗地亮着。',
    en: 'I screened the flame with my cloak. The gold vanished from the crystal’s tip, but a white light still pulsed deep inside.',
  },
);

export const RUINS_OBSERVATIONS = Object.freeze([
  observation(
    'observation-ruins-circles', 'ruinsCircles', 0, 0, 5.85,
    { zh: '逆转的双重魔法阵', en: 'Counterturning Circles' },
    { zh: '魔法遗迹中央，沿青色符文走到坑边', en: 'At the rim of the central pit in the Magic Ruins, inside the cyan ring' },
    {
      zh: '我挑了一道石缝作记号。青色符文从左边掠过，坑里的红纹却从右边慢慢转来。画在纸上，得用两支相反的箭头。',
      en: 'I picked a crack in the stone as a marker. Cyan runes swept past from the left. Red ones crept in from the right. I drew two arrows pointing opposite ways.',
    },
  ),
  RUINS_CRYSTAL,
]);
