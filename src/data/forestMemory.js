export const FOREST_MEMORY = Object.freeze({
  id: 'memory-forest-reunion',
  stationId: 'ancient_forest_clearing',
  captionKeys: ['forestFootsteps', 'forestHello', 'forestShelter', 'forestSeat', 'forestStay'],
  title: { zh: '记忆 · 古树下的重逢', en: 'Memory · Beneath the Old Tree' },
  note: {
    zh: '从前躲雨的树根还在。我们并肩坐下，从第一场雨讲到今天，直到萤火在脚边亮起来。',
    en: 'The root where we used to shelter was still there. Side by side, we talked from that first rain to today, until fireflies lit up at our feet.',
  },
  perspective: {
    zh: '我往旁边挪了挪，像从前那样给他留了个位置。这回没有下雨，他也坐了下来。',
    en: 'I moved over to make room for him, just as I used to. This time it wasn’t raining, and he sat down anyway.',
  },
});

export function hasForestMemory(stop, snapshot) {
  return stop.id === FOREST_MEMORY.stationId && stop.isVisited(snapshot)
    && snapshot.discovered.includes(FOREST_MEMORY.id);
}
