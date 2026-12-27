import { messages } from '../i18n/messages.js';

export const WORLD_REGIONS = Object.freeze({
  central: { zh: '中央大陆', en: 'Central Continent' },
  demon: { zh: '魔大陆', en: 'Demon Continent' },
  millis: { zh: '米里斯大陆', en: 'Millis Continent' },
  begaritt: { zh: '贝伽利特大陆', en: 'Begaritt Continent' },
  heaven: { zh: '天大陆', en: 'Heaven Continent' },
});

export const WORLD_MAP_SIZE = Object.freeze({ width: 1200, height: 760 });

function stop(number, id, region, name, description, world) {
  // The original v1 journal reserved station-02 … station-25. Keep that mapping
  // attached to the stop, independent of which page it appears on.
  const legacyId = number === '01' ? null : `station-${number}`;
  return Object.freeze({
    number, id, legacyId, region, name, description,
    world: Object.freeze({ x: world.x, y: world.y }),
    isVisited({ visitedStations = [] } = {}) {
      return visitedStations.includes(id) || (legacyId !== null && visitedStations.includes(legacyId));
    },
  });
}

export const WORLD_STOPS = Object.freeze([
  stop('01', 'buena_village', 'central', messages.ui.villageName, messages.journal.villageNote, { x: 380, y: 410 }),
  stop('02', 'roa', 'central', { zh: '罗亚', en: 'Roa' }, {
    zh: '从领主宅邸的高墙往下走，街角的面包香一路飘到集市。商队铃声在石板路间回响，旅人总能在这里找到下一程的消息。',
    en: 'Below the manor walls, the smell of fresh bread follows the street to market. Caravan bells echo between the stones, and travelers find news of the next road here.',
  }, { x: 420, y: 330 }),
  stop('03', 'ars', 'central', { zh: '王都亚尔斯', en: 'Royal Capital of Ars' }, {
    zh: '亚斯拉王宫的尖塔越过层层屋顶，给初来王都的人指路。入夜后，城墙上的灯火仍为晚归的马车照亮大道。',
    en: 'The spires of Asura’s palace rise above the rooftops to guide newcomers through the capital. After dusk, lamps along the walls still light the avenue for late coaches.',
  }, { x: 500, y: 300 }),
  stop('04', 'fittoa_camp', 'central', { zh: '菲托亚营地', en: 'Fittoa Camp' }, {
    zh: '营地的告示板上钉满了寻人启事，纸角被风吹得卷了起来。每一张纸都记录着一条仍在延伸的归途。',
    en: 'The wind curls the corners of the missing-person notices pinned to the camp board. Each sheet records a homeward road that has not yet ended.',
  }, { x: 300, y: 360 }),
  stop('05', 'red_dragon_mountains', 'central', { zh: '赤龙山脉', en: 'Red Dragon Mountains' }, {
    zh: '穿过山口时，偶尔有一双巨翼的影子滑过雪线。山风把冰雪和远古传说一起吹进旅人的斗篷。',
    en: 'From the pass, a traveler might glimpse the shadow of great wings crossing the snowline. Mountain wind folds ice and old legends into every traveler’s cloak.',
  }, { x: 540, y: 220 }),

  stop('06', 'migurd_village', 'demon', { zh: '米格路德村', en: 'Migurd Village' }, {
    zh: '村里很少听见交谈声，木勺碰着陶锅的声音格外清楚。安静并不冷清，温柔的目光会替村民说完问候。',
    en: 'In a village of few spoken words, every tap of a wooden spoon against a clay pot carries. Silence is not loneliness here; gentle glances finish each greeting.',
  }, { x: 150, y: 400 }),
  stop('07', 'rikarisu', 'demon', { zh: '里卡里斯', en: 'Rikarisu' }, {
    zh: '沿着环形岩壁的阴影走，就能找到冒险者公会热闹的门厅。岩壁上的风声与大厅里的委托声，组成了这座城的日常节拍。',
    en: 'The shade of the encircling cliffs leads to the busy hall of the Adventurers’ Guild. Wind on the rock and contracts in the hall make up the city’s daily rhythm.',
  }, { x: 210, y: 470 }),
  stop('08', 'petrified_forest', 'demon', { zh: '石化森林', en: 'Petrified Forest' }, {
    zh: '石枝还留着树皮的纹路，风穿过枝杈却听不见叶响。迷路的旅人会用这些年轮般的纹理，记下自己走过的方向。',
    en: 'The stone branches still bear the grain of bark, but no leaves rustle in the wind. Lost travelers read those rings like a record of the direction they have taken.',
  }, { x: 105, y: 535 }),
  stop('09', 'magic_ruins', 'demon', { zh: '魔法遗迹', en: 'Magic Ruins' }, {
    zh: '拂去断柱下的细沙，半圈刻在石板上的魔法阵便露了出来。残留的微光提醒人们，旧时代的门仍可能通向未知之处。',
    en: 'Brushing sand from the foot of a broken column reveals half a magic circle cut into stone. Its lingering glow suggests that an old door may still open onto the unknown.',
  }, { x: 180, y: 585 }),
  stop('10', 'wind_port', 'demon', { zh: '风港', en: 'Wind Port' }, {
    zh: '驶往米里斯的帆船在港湾里等风，桅索轻轻敲着船舷。潮汐一转，远行者便会把魔大陆的尘土留在身后。',
    en: 'Rigging taps against the hulls of ships waiting for a fair wind to Millis. When the tide turns, travelers leave the dust of the Demon Continent behind.',
  }, { x: 285, y: 615 }),

  stop('11', 'zant_port', 'millis', { zh: '赞特港', en: 'Zant Port' }, {
    zh: '走下栈桥，潮湿的海风里已经混进了大森林的草木气息。船帆、树影和陌生的鸟鸣在港口交汇，像一张新手记刚刚翻开。',
    en: 'At the end of the pier, the damp sea breeze already smells of the Great Forest. Sails, tree shadows, and unfamiliar birdsong meet at the port like the first page of a new journal.',
  }, { x: 820, y: 560 }),
  stop('12', 'ancient_forest_clearing', 'millis', { zh: '古森林空地', en: 'Ancient Forest Clearing' }, {
    zh: '古树围出一小片天光，雨后的苔藓上落满了细碎的光斑。这里的每一阵风，都带着树冠深处未被记录的故事。',
    en: 'Ancient trees frame a patch of sky that dapples the rain-soaked moss with light. Every breeze carries a story from beneath the canopy that no one has recorded yet.',
  }, { x: 930, y: 610 }),
  stop('13', 'doldia_village', 'millis', { zh: '多路迪亚村', en: 'Doldia Village' }, {
    zh: '雨季的水漫过树根，村民们仍能沿着高处的木桥串门。桥下的水声让每一次相逢都像穿过一小段森林河流。',
    en: 'When the rains flood the roots, high wooden bridges still carry neighbors from door to door. The water below makes each meeting feel like a short crossing through a forest river.',
  }, { x: 1035, y: 535 }),
  stop('14', 'millishion', 'millis', { zh: '米里希昂', en: 'Millishion' }, {
    zh: '圣都的钟声越过湖面，水里的白色塔影也跟着微微颤动。远道而来的朝圣者会在钟声里重新整理自己的愿望。',
    en: 'As the bells of the holy city ring across the lake, white towers ripple in its reflection. Pilgrims from distant roads sort through their wishes beneath that ringing.',
  }, { x: 930, y: 465 }),
  stop('15', 'holy_port', 'millis', { zh: '圣港', en: 'Holy Port' }, {
    zh: '清晨的码头上，巡礼者和满载行李的商人排在同一条跳板前。海鸥的叫声把不同目的地的旅程，暂时系在同一片海风里。',
    en: 'At dawn, pilgrims and merchants laden with luggage queue at the same gangplank. Gulls tie journeys with different destinations to the same salt wind for a moment.',
  }, { x: 800, y: 500 }),

  stop('16', 'east_port', 'central', { zh: '东港', en: 'East Port' }, {
    zh: '渡船靠岸时，通往内陆的马车已经在东港的仓库前等候。货箱上的印记记录着许多条比海岸更古老的商路。',
    en: 'By the time the ferry docks, inland coaches are waiting outside the warehouses of East Port. Marks on the crates record trade roads older than the coast itself.',
  }, { x: 650, y: 300 }),
  stop('17', 'shirone_capital', 'central', { zh: '西隆王都', en: 'Capital of Shirone' }, {
    zh: '王城脚下的窄巷曲折得很，转过几道弯又能望见同一座塔。城市把旧石墙和新传闻叠在一起，叫人总想再多走一条街。',
    en: 'The lanes below the castle twist until the same tower appears around another corner. Old stone walls and new rumors overlap, inviting every traveler one street farther.',
  }, { x: 730, y: 385 }),
  stop('18', 'rosenburg', 'central', { zh: '罗森堡', en: 'Rosenburg' }, {
    zh: '北方的雪落得早，旅店门口总摆着一排沾雪的长靴。炉火和热汤让每位过客都愿意把故事多留一晚。',
    en: 'Snow comes early in the north, lining the inn porch with a row of frosted boots. Hearth fire and hot soup persuade every passerby to leave their story one night longer.',
  }, { x: 460, y: 130 }),
  stop('19', 'sharia', 'central', { zh: '夏利亚', en: 'Sharia' }, {
    zh: '魔法都市入夜后，书店橱窗里的灯常常比街灯亮得更久。石板路下流动的魔力，让连夜色都显得清醒。',
    en: 'In the city of magic, bookshop windows often stay lit long after the streetlamps go out. Magic flowing beneath the stone keeps even the night wide awake.',
  }, { x: 600, y: 160 }),
  stop('20', 'ranoa_university', 'central', { zh: '拉诺亚魔法大学', en: 'Ranoa University of Magic' }, {
    zh: '下课的钟声一响，抱着厚书的学生便涌进积雪的庭院。每一扇亮着灯的窗后，都可能藏着下一项改变旅途的研究。',
    en: 'At the bell, students clutching heavy books spill into the snowy courtyard. Behind every lit window may be a study capable of changing someone’s journey.',
  }, { x: 700, y: 135 }),

  stop('21', 'bazaar', 'begaritt', { zh: '巴扎尔', en: 'Bazaar' }, {
    zh: '沙漠商队在彩色篷布下歇脚，给下一程的水囊灌满清水。香料和驼铃越过摊位，把遥远绿洲的消息带到脚边。',
    en: 'Caravans rest under bright awnings and fill their waterskins for the next desert crossing. Spices and camel bells bring news of distant oases to every stall.',
  }, { x: 860, y: 190 }),
  stop('22', 'rapan', 'begaritt', { zh: '迷宫都市拉庞', en: 'Labyrinth City of Rapan' }, {
    zh: '巨大的白骨拱在街道上方，给来往的迷宫探索者遮去烈日。城里每一盏灯，都像在提醒人们还有一条深路没有走完。',
    en: 'Enormous white bones arch above the streets, shading labyrinth explorers from the sun. Every lamp in the city seems to remind travelers that one more deep road remains unfinished.',
  }, { x: 1010, y: 175 }),
  stop('23', 'teleportation_labyrinth', 'begaritt', { zh: '转移迷宫', en: 'Teleportation Labyrinth' }, {
    zh: '石室里的转移魔法阵泛着微光，地图上的两点在这里仅隔一步。空气中残留的震颤，让每一次选择方向都显得格外郑重。',
    en: 'In the glow of a teleportation circle, two distant points on the map lie a step apart. A tremor lingers in the air, making every choice of direction feel momentous.',
  }, { x: 1090, y: 290 }),
  stop('24', 'heaven_cliff', 'heaven', { zh: '天大陆断崖', en: 'Heaven’s Cliff' }, {
    zh: '站在断崖边向下看，云海的缝隙里偶尔闪过一线海蓝。高空的风把人的声音带远，也把群山的回响带回来。',
    en: 'From the cliff edge, a sliver of blue sea occasionally shines through the clouds below. High wind carries a traveler’s voice away and returns the echo of the mountains.',
  }, { x: 180, y: 110 }),
  stop('25', 'skyfolk_village', 'heaven', { zh: '天族村落', en: 'Skyfolk Village' }, {
    zh: '高原上的村落迎着长风，屋檐下的细绳系满了报风向的彩带。村民凭着彩带判断天气，也凭着风声辨认远方的来客。',
    en: 'On the windswept plateau, ribbons tied beneath the village eaves tell which way the wind blows. Villagers read the weather in those ribbons and recognize distant visitors by the wind’s voice.',
  }, { x: 320, y: 75 }),
]);
