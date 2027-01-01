import { JOURNAL_STATIONS } from './journalStations.js';
import { FLAVOR_IDS } from './buenaFlavors.js';
import { KELLY_SOUP } from './shariaFlavors.js';
import { FOREST_MEMORY, hasForestMemory } from './forestMemory.js';
import { OBSERVATION_IDS } from './buenaObservations.js';
import { RUINS_OBSERVATIONS } from './ruinsObservations.js';

const text = (zh, en) => Object.freeze({ zh, en });
const steps = (...items) => Object.freeze(items.map(([zh, en]) => text(zh, en)));

const flavor = (id, name, anecdote, recipe, tastePlace = text('布耶纳村旅舍餐厅', 'Buena Village Inn Dining Room')) => Object.freeze({
  kind: 'flavor',
  id,
  stationId: 'buena_village',
  region: 'central',
  name,
  anecdote,
  recipe,
  tastePlace,
  trackTarget: 'inn-stew-table',
});

export const JOURNAL_FLAVORS = Object.freeze([
  flavor(
    'flavor-root-vegetables',
    text('田园根茎炖菜', 'Root Vegetable Stew'),
    text('村北田地的根茎把汤底煮出柔和甜味，是旅舍最先端上的一勺暖意。', 'Roots from the northern fields give the broth a gentle sweetness—the inn’s first warm spoonful for a traveler.'),
    steps(
      ['切块根茎，先在锅底用黄油煎香。', 'Dice the roots and brown them in butter.'],
      ['加入清水和大麦，小火煮至根茎变软。', 'Add water and barley, then simmer until the roots soften.'],
      ['撒入盐与干香草，再焖五分钟。', 'Season with salt and dried herbs, then cover for five minutes.'],
      ['趁热盛入木碗，配一片粗面包。', 'Serve hot in a wooden bowl with a slice of coarse bread.'],
    ),
  ),
  flavor(
    'flavor-smoked-herbs',
    text('壁炉烟香炖菜', 'Hearth-Smoked Herb Stew'),
    text('香草挂在壁炉上慢慢吸收木烟，端上桌时，火光也像留在汤面。', 'Herbs hung by the hearth slowly take on the scent of woodsmoke, leaving a trace of firelight in the bowl.'),
    steps(
      ['将洋葱和胡萝卜在铸铁锅里炒软。', 'Soften onion and carrot in a cast-iron pot.'],
      ['倒入高汤，放进豆子与土豆煮开。', 'Pour in stock and add beans and potatoes.'],
      ['把烟熏香草束放入锅中，小火煨煮。', 'Add a bundle of smoked herbs and simmer gently.'],
      ['出锅前取出香草束，撒上新鲜叶片。', 'Remove the herb bundle and scatter fresh leaves before serving.'],
    ),
  ),
  flavor(
    'flavor-winter-beans',
    text('冬豆安行炖菜', 'Winter Bean Traveler Stew'),
    text('冬豆煮得绵软，像给长途跋涉后的胃留出一处安静的休息站。', 'Winter beans turn soft and make a quiet resting place for a stomach after a long road.'),
    steps(
      ['把浸泡过的冬豆沥干，和蒜瓣一起下锅。', 'Drain soaked winter beans and add them with garlic.'],
      ['加入高汤，煮开后撇去浮沫。', 'Add stock, bring it to a boil, and skim the foam.'],
      ['放入切碎的芹菜，小火煮至豆皮开裂。', 'Add chopped celery and simmer until the bean skins split.'],
      ['用黑胡椒调味，连汤一起盛出。', 'Season with black pepper and serve with the broth.'],
    ),
  ),
  flavor(
    'flavor-sweet-carrot',
    text('蜜甜胡萝卜炖菜', 'Honey-Carrot Stew'),
    text('胡萝卜的清甜照亮了整锅汤，像午后穿过麦穗的那一束金光。', 'The carrots brighten the whole pot with a clean sweetness, like afternoon light through the wheat.'),
    steps(
      ['把小胡萝卜切成滚刀块，和洋葱同炒。', 'Cut young carrots into chunks and sauté with onion.'],
      ['加入高汤和一小匙蜂蜜，煮至沸腾。', 'Add stock and a spoonful of honey, then bring to a boil.'],
      ['转小火，煮到胡萝卜可以用木勺压开。', 'Lower the heat until the carrots yield to a wooden spoon.'],
      ['用酸奶油点缀，趁热享用。', 'Finish with a dollop of sour cream and serve hot.'],
    ),
  ),
  flavor(
    'flavor-wild-onion',
    text('野葱醒香炖菜', 'Wild Onion Finish Stew'),
    text('野葱的辛香在最后一刻醒来，像村道拐角吹来的一阵短风。', 'Wild onion wakes at the very end, sharp as a brief breeze around a village corner.'),
    steps(
      ['将土豆和南瓜切块，放入高汤煮软。', 'Simmer cubed potato and squash in stock until tender.'],
      ['加入豆子与胡椒，继续煮至汤汁浓稠。', 'Add beans and pepper, then cook until the broth thickens.'],
      ['关火后拌入切碎的野葱。', 'Fold in chopped wild onion after taking the pot off the heat.'],
      ['静置两分钟，让葱香融入汤底。', 'Rest for two minutes so the onion settles into the broth.'],
    ),
  ),
  flavor(
    'flavor-barley-broth',
    text('粮仓大麦浓汤', 'Granary Barley Broth'),
    text('大麦让汤汁变得厚实，木勺划过锅底时，能闻到粮仓干净的木香。', 'Barley gives the broth a hearty body, with the clean wooden scent of a granary beneath the spoon.'),
    steps(
      ['把大麦淘洗干净，在干锅中烘出香气。', 'Rinse the barley and toast it in a dry pot.'],
      ['倒入高汤和切碎的根茎，煮沸。', 'Add stock and chopped roots, then bring to a boil.'],
      ['盖锅小火煮到大麦饱满，偶尔搅拌。', 'Cover and simmer until the barley plumps, stirring now and then.'],
      ['用盐调味，撒上欧芹碎。', 'Season with salt and scatter chopped parsley.'],
    ),
  ),
  flavor(
    'flavor-forest-mushroom',
    text('雨后林菇炖菜', 'After-Rain Forest Mushroom Stew'),
    text('林间蘑菇添上一丝湿润土香，仿佛雨后的山坡还停留在旅舍窗外。', 'Forest mushrooms add damp earthiness, as if the hillside after rain still waits outside the inn window.'),
    steps(
      ['刷净蘑菇，撕成大小相近的片。', 'Brush the mushrooms clean and tear them into even pieces.'],
      ['用油煎至边缘变褐，盛出备用。', 'Sear them in oil until the edges brown, then set aside.'],
      ['煸香蒜和洋葱，加入高汤与土豆。', 'Fry garlic and onion, then add stock and potatoes.'],
      ['放回蘑菇，小火煮熟后撒上百里香。', 'Return the mushrooms, simmer through, and finish with thyme.'],
    ),
  ),
  flavor(
    'flavor-river-salt',
    text('河盐清晨炖菜', 'River-Salt Morning Stew'),
    text('一撮河盐留住水边清晨的味道，也让炖菜的甜与香变得更清楚。', 'A pinch of river salt keeps the taste of a waterside morning and sharpens every sweet, savory note.'),
    steps(
      ['把南瓜和白豆放入清汤中煮开。', 'Bring squash and white beans to a boil in a clear broth.'],
      ['加入芹菜和少量香草，煮至南瓜变软。', 'Add celery and a little herb, cooking until the squash softens.'],
      ['关小火，分三次撒入河盐并试味。', 'Lower the heat and add river salt in three pinches, tasting as you go.'],
      ['用薄荷叶点缀，保持汤味清亮。', 'Garnish with mint to keep the broth bright and clear.'],
    ),
  ),
  flavor(
    'flavor-sun-dried-tomato',
    text('晚霞番茄炖菜', 'Sun-Dried Tomato Stew'),
    text('晒干番茄在热汤里重新舒展开，酸甜像一小片落在碗里的晚霞。', 'Sun-dried tomato unfolds in the hot broth, tart and sweet as a little sunset in the bowl.'),
    steps(
      ['用温水泡软番茄，保留浸泡汁。', 'Soak the tomatoes in warm water and keep the soaking liquid.'],
      ['煎香蒜片，加入番茄、土豆和浸泡汁。', 'Sizzle sliced garlic, then add tomato, potato, and the soaking liquid.'],
      ['倒入高汤，小火煮到汤色变红。', 'Add stock and simmer until the broth turns red.'],
      ['撒上罗勒碎，配烤面包食用。', 'Finish with torn basil and serve with toast.'],
    ),
  ),
  flavor(
    'flavor-meadow-milk',
    text('牧场牛奶炖菜', 'Meadow-Milk Stew'),
    text('一勺牧场牛奶让汤面柔和下来，连风吹过草地的感觉也变得清晰。', 'A spoonful of meadow milk softens the broth and makes the grassland breeze feel close.'),
    steps(
      ['把土豆、洋葱和芹菜煮到刚刚变软。', 'Simmer potato, onion, and celery until just tender.'],
      ['将面粉和黄油炒成浅色糊，慢慢添入高汤。', 'Make a pale roux with flour and butter, then whisk in stock.'],
      ['倒回锅中，加入牛奶并保持小火。', 'Return it to the pot, add milk, and keep the heat low.'],
      ['用盐和肉豆蔻调味，勿让汤沸腾。', 'Season with salt and nutmeg without letting the soup boil.'],
    ),
  ),
  flavor(
    'flavor-traveler-finish',
    text('远行者收尾炖菜', 'Traveler’s Final Stew'),
    text('最后的香气把一路收集的风味串在一起，是布耶纳村留给远行者的味道。', 'The final aroma ties together every flavor gathered on the road—the taste Buena Village leaves with a traveler.'),
    steps(
      ['把当天剩下的根茎、豆子和香草切碎。', 'Chop the day’s remaining roots, beans, and herbs.'],
      ['加入高汤，煮到所有食材都熟透。', 'Add stock and simmer until every ingredient is tender.'],
      ['用一匙番茄酱和牛奶调整酸甜与浓度。', 'Balance the tang and body with tomato paste and milk.'],
      ['由旅人自己撒上最后一撮盐，记下这一碗。', 'Let the traveler add the final pinch of salt and record the bowl.'],
    ),
  ),
  Object.freeze({
    ...KELLY_SOUP,
    kind: 'flavor',
    region: 'central',
    requiresTaste: true,
    name: text('凯利香料浓汤', 'Kelly’s Spiced Soup'),
    tastePlace: text('夏利亚西侧旅舍，红白檐篷下的窗边餐桌', 'By the window under the red and white awning at the west inn in Sharia'),
    anecdote: text(
      '凯利把香料另盛一碟。先尝一口南瓜的甜，再把辣椒粉撒在面包上，蘸着汤吃。街上的雪还没停，手心已经暖了。',
      'Kelly serves the spices on the side. Taste the sweet squash first, then dust the bread with paprika and dip it in. My hands warmed up long before the snow stopped.',
    ),
    recipe: steps(
      ['用黄油炒软洋葱，放入切块的南瓜。', 'Soften an onion in butter and add cubed squash.'],
      ['加高汤和一颗八角，煮到南瓜酥软，捞出八角。', 'Add stock and one star anise. Simmer until tender, then remove the star anise.'],
      ['把南瓜压成泥，拌入奶油，撒上烤面包丁和香草。', 'Mash the squash, stir in cream, and scatter croutons and herbs on top.'],
      ['把红椒粉和姜黄盛在小碟里，配热面包一起端上桌。', 'Serve with warm bread and a little dish of paprika and turmeric.'],
    ),
  }),
]);

export function getStationSummary(stop, snapshot) {
  if (stop.id === 'sharia' && snapshot.discovered.includes('snow-letter-picked')) {
    const delivered = snapshot.discovered.includes('snow-letter-delivered');
    const note = delivered
      ? text('雪地里的回信 · 雪铃邮筒的小铜旗升了起来。', 'Letter in the Snow · The little brass flag rose above the snowbell postbox.')
      : text('雪地里的回信 · 去雪街北段西侧找雪铃邮筒。', 'Letter in the Snow · Find the snowbell postbox on the west side of northern Snow Street.');
    stop = { ...stop, description: text(stop.description.zh + ' ' + note.zh, stop.description.en + ' ' + note.en) };
  }
  if (stop.id === 'wind_port' && stop.isVisited(snapshot)) {
    const entries = [stop.description];
    if (snapshot.discovered.includes('wind-port-beacons')) {
      entries.push(text('夜航印记 · 三道灯标。回头望去，三对绿灯在水面上排成一条回家的路。', 'Night passage · Three gates. Behind me, three pairs of green lights traced the way home.'));
    }
    if (snapshot.discovered.includes('wind-port-fat-fish')) {
      entries.push(text('旅途偶遇 · 大肥鱼。它提着小灯陪我走了一段。天快亮了，换我守夜吧。', 'Chance encounter · The Big Fat Fish. It kept me company with a little lantern. Dawn is near. My turn to keep watch.'));
    }
    return text(entries.map(entry => entry.zh).join(' '), entries.map(entry => entry.en).join(' '));
  }
  if (stop.id === 'magic_ruins' && stop.isVisited(snapshot)) {
    const notes = RUINS_OBSERVATIONS.filter(item => snapshot.observed.includes(item.id));
    const entries = [stop.description, ...notes.map(item => item.note)];
    return text(entries.map(entry => entry.zh).join(' '), entries.map(entry => entry.en).join(' '));
  }
  if (stop.id !== KELLY_SOUP.stationId || !stop.isVisited(snapshot) || !snapshot.flavors.includes(KELLY_SOUP.id)) {
    return stop.description;
  }
  return text(
    `${stop.description.zh} 我在旅舍窗边喝完了凯利香料浓汤。推开空碗，才发现玻璃上的雾气已经把钟楼藏了起来。`,
    `${stop.description.en} By the time I finished Kelly’s Spiced Soup at the inn window, the glass had steamed up and the clock tower had vanished.`,
  );
}

const observation = (id, name, location, note) => Object.freeze({
  kind: 'observation',
  id,
  stationId: 'buena_village',
  name,
  location,
  note,
});

export const JOURNAL_OBSERVATIONS = Object.freeze([
  observation(
    'observation-deer-pond',
    text('池塘边的梅花鹿', 'Pond-side Deer'),
    text('村南池塘边', 'By the south village pond'),
    text('成年鹿先抬头确认风向，幼鹿才低头饮水；水面每一次波纹都让它们的耳朵轻轻转动。', 'The doe checks the wind before the fawn drinks; every ripple on the pond turns their ears a little.'),
  ),
  observation(
    'observation-sparrows-windmill',
    text('风车旁的麻雀群', 'Windmill Sparrows'),
    text('北侧风车地基', 'At the north windmill foundation'),
    text('麻雀顺着风车叶片切出的气流盘旋，落地时总挑选被阳光晒暖的木桩。', 'The sparrows circle in the air cut by the sails and always choose sun-warmed posts when they land.'),
  ),
  observation(
    'observation-swallows-eaves',
    text('屋檐下的燕子', 'Eaves Swallows'),
    text('旅舍西侧屋檐', 'Under the inn’s west eaves'),
    text('燕子掠过木梁时几乎不扇动翅膀，叫声短得像一笔划过纸面的蓝墨线。', 'The swallows barely move their wings beneath the beams; their calls are short blue strokes across the page.'),
  ),
  observation(
    'observation-butterflies-fence',
    text('篱笆边的蝴蝶', 'Fence-side Butterflies'),
    text('西侧花篱旁', 'Beside the west flower fence'),
    text('蝴蝶在野花间交替停落，风大时会躲到篱笆背阴处，等花茎重新直起。', 'The butterflies trade places among the wildflowers, hiding behind the fence when the wind bends the stems.'),
  ),
  observation(
    'observation-hare-hillside',
    text('山坡草丛里的野兔', 'Hare in the Hillside Grass'),
    text('东侧山坡草地', 'The east hillside grass'),
    text('野兔跳起时露出耳尖后的浅色绒毛，落地后先听风车声，再决定往哪一丛草里钻。', 'The hare shows pale fur behind its ears as it hops, then listens to the windmill before choosing its next patch of grass.'),
  ),
  ...RUINS_OBSERVATIONS,
]);

const shariaNotes = {
  rudeus: text(
    '我在雪地上画了个小小的魔法阵。还没走到钟楼，回头一看，只剩两道车辙了。',
    'I drew a tiny magic circle in the snow. Before I reached the clock tower, I looked back. Only the two cart tracks remained.',
  ),
  sylphiette: text(
    '旅舍窗台上积了厚厚一层雪。我用手指往里拨了拨，指尖碰到的玻璃竟是暖的。',
    'Snow lay thick on the inn windowsill. I brushed a little aside and felt the warmth of the glass against my fingertips.',
  ),
  roxy: text(
    '书店檐下那盏灯没有灯芯。我站在雪里看了好一会儿，才在灯座上找到一圈细小的刻纹。',
    'The lantern outside the bookshop has no wick. It took me quite a while in the snow to spot the fine ring of runes around its base.',
  ),
  eris: text(
    '从旅舍跑到钟楼，只要穿过两排挂灯。回来的时候我放慢了脚步。雪落在灯底下，像金子一样。',
    'It’s only two strings of lanterns from the inn to the clock tower. I ran there. On the way back I slowed down. Under the lamps, the snow looked like gold.',
  ),
};

const fallbackNote = {
  rudeus: stop => text(
    `我把${stop.name.zh}的路线画在手记边角，下一次经过时再补上细节。`,
    `I sketch the route through ${stop.name.en} in the margin and will add details when I pass again.`,
  ),
  sylphiette: stop => text(
    `在${stop.name.zh}，我最想记住的是让人安心的声音。`,
    `In ${stop.name.en}, I would remember the sounds that make a place feel safe.`,
  ),
  roxy: stop => text(
    `我会在${stop.name.zh}寻找值得查证的魔力痕迹与旧知识。`,
    `At ${stop.name.en}, I would look for magical traces and knowledge worth checking.`,
  ),
  eris: stop => text(
    `${stop.name.zh}的路还可以再走一遍，脚步会告诉我哪里最值得停留。`,
    `I would walk ${stop.name.en} once more; my feet would tell me where it is worth stopping.`,
  ),
};

const character = (id, title, owner, accent, unlock, note) => Object.freeze({
  id,
  title,
  owner,
  accent,
  unlock,
  note,
  fallback: fallbackNote[id],
});

const hasFlavor = snapshot => snapshot.flavors.some(id => FLAVOR_IDS.includes(id));
const hasObservation = snapshot => snapshot.observed.some(id => OBSERVATION_IDS.includes(id));
const hasReachedErisGate = snapshot => snapshot.visitedStations.some(id => [
  'wind_port', 'sharia', 'station-10', 'station-19',
].includes(id));

export const JOURNAL_CHARACTERS = Object.freeze([
  character(
    'rudeus',
    text('我的笔记', 'My Notes'),
    text('鲁迪乌斯', 'Rudeus'),
    '#9b4c32',
    (stop, snapshot) => stop.isVisited(snapshot),
    text('风车下的麦浪把村口照得很亮；我决定从这里开始，把每一段安静的风景写下来。', 'The wheat beneath the windmill brightens the village entrance; I decide to begin here and record every quiet view.'),
  ),
  character(
    'sylphiette',
    text('希露菲叶特的视角', 'Sylphiette’s View'),
    text('希露菲叶特', 'Sylphiette'),
    '#477d78',
    (stop, snapshot) => stop.id === FOREST_MEMORY.stationId ? hasForestMemory(stop, snapshot) : stop.isVisited(snapshot),
    text('村道上的风把面包香送得很远，大家互相打招呼的声音让这里像一处温暖的家。', 'The lane wind carries the smell of bread, and neighbors greeting one another makes this place feel like home.'),
  ),
  character(
    'roxy',
    text('洛琪希的视角', 'Roxy’s View'),
    text('洛琪希', 'Roxy'),
    '#536ca5',
    (stop, snapshot) => stop.isVisited(snapshot) && (hasFlavor(snapshot) || hasObservation(snapshot)),
    text('这里的风与水都很平静，正适合把旅途中的发现整理成可以反复查阅的知识。', 'The wind and water here are calm, ideal for arranging a journey’s discoveries into knowledge worth revisiting.'),
  ),
  character(
    'eris',
    text('艾莉丝的视角', 'Eris’s View'),
    text('艾莉丝', 'Eris'),
    '#a64d59',
    (stop, snapshot) => stop.isVisited(snapshot) && hasReachedErisGate(snapshot),
    text('远处的山坡看起来很安静，但只要走近，就会发现每一丛草都藏着动静。', 'The distant hillside looks quiet, but every tuft of grass hides movement once you get close.'),
  ),
]);

export function isCharacterUnlocked(characterEntry, stop, snapshot) {
  return Boolean(characterEntry?.unlock?.(stop, snapshot));
}

export function getCharacterNote(characterEntry, stop) {
  if (stop.id === FOREST_MEMORY.stationId && characterEntry?.id === 'sylphiette') return FOREST_MEMORY.perspective;
  if (stop.id === 'sharia') return shariaNotes[characterEntry?.id];
  return characterEntry?.note && stop.id === 'buena_village'
    ? characterEntry.note
    : characterEntry?.fallback?.(stop);
}

export function getJournalStation(id) {
  return JOURNAL_STATIONS.find(stop => stop.id === id) ?? null;
}
