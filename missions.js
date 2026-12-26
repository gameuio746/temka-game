/* КОШАЧЬЯ СЕМЕЙКА 2: НОВОГОДНЯЯ СУЕТА — missions.js (файл 4)
 * Требует: window.THREE (или GAME.THREE) и window.GAME { scene, player, ... }.
 * Подключать после первых трёх файлов, затем вызвать initMissions() и каждый кадр updateMissions(dt).
 * Свои координаты точек: GAME.missionPoints = { sofa:{x,z}, ... }
 */
(function () {
  'use strict';

  var T, G, M, root, hud, marker, cur = null, dialog = null, cine = null;
  var actors = {}, temps = [], keys = {}, queue = [], distractors = [], fx = [];
  var shopEl = null, finalEl = null, collar = null, radarMarks = [], bonusFish = null;
  var last = null, groundY = null, air = false, wasAir = false, landed = false;
  var msgCool = 0, hudTimer = 0, ready = false, lockPos = null, saveRef = null;

  /* ===================== КАРТА ===================== */
  // ключ: [алиасы комнаты в GAME.rooms, смещение от центра комнаты [dx,dz], запасные координаты [x,z]]
  var P = {
    kitchen: ['kitchen кухня', [0, 0], [0, 0]],
    sofa: ['kitchen кухня', [-1.5, -1], [-1.5, -1]],
    bowl: ['kitchen кухня', [1.2, -0.8], [1.2, -0.8]],
    fridge: ['kitchen кухня', [1.8, 1], [1.8, 1]],
    microwave: ['kitchen кухня', [1.8, -1.6], [1.8, -1.6]],
    cornerTable: ['kitchen кухня', [-1.8, 1.4], [-1.8, 1.4]],
    hall: ['prihozhaya hallway entry прихожая', [0, 0], [0, 4.5]],
    radiator: ['prihozhaya hallway entry прихожая', [1, 0.5], [1, 5]],
    hallCloset: ['prihozhaya hallway entry прихожая', [-1, 0], [-1, 4.5]],
    veranda: ['veranda веранда', [0, 0], [0, 8]],
    gazebo: ['gazebo беседка', [0, 0], [4, 12]],
    yard: ['yard двор', [0, 0], [0, 12]],
    pool: ['pool бассейн', [0, 0], [-6, 13]],
    garage: ['garage whiteGarage гараж', [0, 0], [10, 9]],
    gate: ['gate ворота', [0, 0], [10, 17]],
    oldGarage: ['oldGarage старыйГараж', [0, 0], [15, 8]],
    cellar2: ['cellar2 basement2 подвал2', [0, 0], [12.5, 7]],
    volier: ['volier aviary kennel вольер', [0, 0], [15, 14]],
    strawberry: ['strawberry грядки', [0, 0], [-11, 16]],
    greenhouse: ['greenhouse парник', [0, 0], [-11, 10]],
    woodpile: ['woodpile поленница', [0, 0], [-7, 19]],
    banya: ['banya баня', [0, 0], [-14, 20]],
    banyaIn: ['banya баня', [1, 1], [-13, 21]],
    coop: ['coop chicken курятник', [0, 0], [13, 20]],
    fence: ['fence забор', [0, 0], [0, 23]],
    forest: ['forest лес', [0, 0], [6, 28]],
    birch: ['birch берёза берёзы', [0, 0], [-5, 22]],
    neighbor: ['neighbor соседи', [0, 0], [-5, 30]],
    doghouse: ['neighbor соседи', [-4, 1], [-10, 31]],
    smokehouse: ['smokehouse коптильня', [0, 0], [0, 31]],
    boiler: ['boiler boilerRoom котельная', [0, 0], [-6, 4]],
    boilerDoor: ['boiler boilerRoom котельная', [-1, -1], [-7, 3]],
    corridor: ['corridor hata коридор', [0, 0], [0, -5]],
    carpet: ['corridor hata коридор', [0, -1], [0, -6]],
    pot: ['corridor hata коридор', [1.2, 0.8], [1.2, -4.2]],
    kobur: ['kobur кобурок', [0, 0], [-4, -3]],
    toilet: ['toilet туалет', [0, 0], [-7, -3]],
    bathroom: ['bathroom vanna ванна', [0, 0], [-7, -6]],
    attic: ['attic чердак', [0, 0], [-4, -8]],
    living: ['living gostinaya гостиная', [0, 0], [5, -3]],
    tv: ['living gostinaya гостиная', [1.5, -1], [6.5, -4]],
    universal: ['universal универсальная', [0, 0], [5, -8]],
    hall2: ['bigHall festiveHall зал', [0, 0], [0, -12]],
    grandmaRoom: ['grandma grandmaRoom бабушкина', [0, 0], [10, -3]],
    irinaRoom: ['irina irinaRoom ирины', [0, 0], [10, 2]],
    denisRoom: ['denis denisRoom дениса', [0, 0], [10, -8]],
    cellar1: ['cellar1 basement basement1 подвал1', [0, 0], [-13, -5]],
    cellarJars: ['cellar1 basement basement1 подвал1', [-2, -2], [-15, -7]],
    cellarDeep: ['cellar1 basement basement1 подвал1', [-4, -4], [-17, -10]]
  };

  var OUTDOOR = ['yard', 'gazebo', 'pool', 'gate', 'volier', 'strawberry', 'greenhouse', 'woodpile', 'fence', 'forest', 'birch', 'neighbor', 'coop'];

  /* ===================== ПЕРСОНАЖИ ===================== */
  // id: [имя, тип, цвет, масштаб, алиасы]
  var CH = {
    iriska: ['Ириска', 'cat', 0xd98a3d, 1, 'ириска mom мама'],
    barmaley: ['Бармалей', 'cat', 0x6b6b70, 1.05, 'бармалей brother'],
    mishka: ['Мишка', 'cat', 0x8c939c, 0.55, 'мишка'],
    bantik: ['Бантик', 'cat', 0x17171a, 0.55, 'бантик'],
    baikal: ['Байкал', 'dog', 0x8a6a45, 1.3, 'байкал'],
    buran: ['Буран', 'dog', 0xf3f5f7, 1.7, 'буран alabai'],
    tosya: ['Тося', 'dachs', 0x8b4a22, 0.8, 'тося tosia'],
    shram: ['Шрам', 'cat', 0x7a4a2a, 1.15, 'шрам'],
    klyk: ['Клык', 'cat', 0x44444c, 1.05, 'клык'],
    bochka: ['Бочка', 'cat', 0xb9a27a, 1.3, 'бочка'],
    fox: ['Лиса', 'dog', 0xe2661a, 0.8, 'лиса'],
    grandma: ['Бабушка', 'human', 0x7a3f8f, 1.56, 'бабушка babushka'],
    denis: ['Денис', 'human', 0x2f6fb0, 1.6, 'денис'],
    alina: ['Алина', 'human', 0xc0457a, 1.62, 'алина'],
    polina: ['Полина', 'human', 0xe08ab0, 1.5, 'полина'],
    valera: ['Валера', 'human', 0x4a5d43, 1.78, 'валера'],
    veronika: ['Вероника', 'human', 0x2e9c8a, 1.68, 'вероника'],
    ira: ['Ира', 'human', 0xb33a3a, 1.66, 'ира irina ирина'],
    violetta: ['Виолетта', 'human', 0x8a63d2, 1.7, 'виолетта'],
    sasha: ['Саша', 'human', 0x53652f, 1.86, 'саша'],
    father: ['Отец', 'cat', 0x0b0b0e, 1.55, 'father отец boss']
  };

  /* ===================== МАГАЗИН ===================== */
  var SHOP = [
    ['scarf', '🧣', 'Вязаный шарфик для Тёмки', 'Замерзание в сугробах вдвое медленнее', 20],
    ['booties', '🧦', 'Зимние пинетки-носочки', 'Лапам не страшен снег, +30% скорости в сугробах', 30],
    ['collar', '💡', 'Неоновый ошейник', 'Освещает подвалы и ночной двор', 25],
    ['slippers', '🥿', 'Бесшумные тапочки-лапки', 'Люди, Тося и Буран почти не слышат шаги', 35],
    ['laser', '🔴', 'Лазерная указка', '[Q] отвлекает людей, кур и котят', 30],
    ['squeaker', '🐭', 'Мышь-пищалка', '[G] бросить: отвлекает крыс и Бурана', 18],
    ['windmouse', '🛞', 'Заводная мышка', '[H] бегает и отвлекает людей в радиусе 10 м', 28],
    ['mint', '🌿', 'Кошачья мята (расходник)', '[V] выносливость и высокий прыжок на 40 с', 8, true],
    ['cream', '🥛', 'Двойная сметана (расходник)', '[N] 100% здоровья и сытости', 10, true],
    ['radar', '📡', 'Кошачий радар', 'Видно рыбок, крыс и семью сквозь стены', 40],
    ['santa', '🎅', 'Колпачок и жилетка для Бармалея', 'Праздничная одежда для брата', 22],
    ['bows', '🎀', 'Бантики для котят', 'Красный для Бантика, синий для Мишки', 16],
    ['brooch', '❄️', 'Брошка-снежинка для Ириски', 'Мама незаметнее при добыче еды', 24],
    ['bone', '🦴', 'Косточка и плед для Байкала', 'Греет пса и ускоряет его помощь', 26]
  ];

  /* ===================== КОНСТРУКТОРЫ ЗАДАЧ ===================== */
  function O(base, extra) { for (var k in extra) base[k] = extra[k]; return base; }
  function go(text, at, x) { return O({ k: 'go', text: text, at: at }, x); }
  function use(text, at, label, x) { return O({ k: 'use', text: text, at: at, label: label }, x); }
  function talk(text, npc, at, lines, x) { return O({ k: 'talk', text: text, npc: npc, at: at, lines: lines }, x); }
  function multi(text, parts, x) { return O({ k: 'multi', text: text, parts: parts }, x); }
  function collect(text, at, n, item, x) { return O({ k: 'collect', text: text, at: at, n: n, item: item }, x); }
  function hunt(text, at, n, item, x) { return O({ k: 'catch', text: text, at: at, n: n, item: item }, x); }
  function fight(text, at, foes, x) { return O({ k: 'fight', text: text, at: at, foes: foes }, x); }
  function herd(text, at, to, n, item, x) { return O({ k: 'herd', text: text, at: at, to: to, n: n, item: item }, x); }
  function guard(text, at, who, dur, x) { return O({ k: 'guard', text: text, at: at, who: who, dur: dur }, x); }
  function lead(text, who, from, to, x) { return O({ k: 'lead', text: text, who: who, from: from, to: to }, x); }
  function sneak(text, to, watch, x) { return O({ k: 'sneak', text: text, to: to, watch: watch }, x); }
  function wait(text, at, dur, x) { return O({ k: 'wait', text: text, at: at, dur: dur }, x); }
  function meow(text, at, n, x) { return O({ k: 'meow', text: text, at: at, n: n }, x); }
  function follow(text, who, from, to, x) { return O({ k: 'follow', text: text, who: who, from: from, to: to }, x); }
  function lure(text, who, at, x) { return O({ k: 'lure', text: text, who: who, at: at }, x); }
  function rats(n, hp) { var a = []; for (var i = 0; i < n; i++) a.push({ kind: 'rat', name: 'Крыса', hp: hp || 2, dmg: 6, speed: 1.7 }); return a; }
  function gang() {
    return [
      { kind: 'shram', name: 'Шрам', hp: 6, dmg: 9, speed: 2 },
      { kind: 'klyk', name: 'Клык', hp: 4, dmg: 7, speed: 2.3 },
      { kind: 'bochka', name: 'Бочка', hp: 5, dmg: 8, speed: 1.3 }
    ];
  }

  /* ===================== 30 МИССИЙ ===================== */
  var MISSIONS = [
    ['Холодное пробуждение', [
      multi('Проснуться на оранжевом диване, осмотреть пустую миску и поговорить с Ириской', [
        use('Потянуться и проснуться на диване', 'sofa', 'Проснуться', { say: 'Тёмка: Мррр… Холодно. Мишка и Бантик сопят под боком.' }),
        use('Осмотреть пустую миску', 'bowl', 'Осмотреть миску', { say: 'Тёмка: Пусто. Даже запаха не осталось.' }),
        talk('Поговорить с Ириской', 'iriska', 'sofa', ['Ириска: Тёмка, еды мало, а на дворе мороз.', 'Бармалей: Я бы съел даже ёлку!', 'Ириска: Осмотри двор и проведай Байкала.'])
      ]),
      multi('Выйти через веранду во двор и проверить замёрзший бассейн-восьмёрку', [
        go('Сине-оранжевая дверь веранды', 'veranda'),
        use('Проверить лёд бассейна (напротив оранжевой беседки)', 'pool', 'Потрогать лёд', { say: 'Тёмка: Бррр! Бассейн-восьмёрка промёрз насквозь.' })
      ]),
      multi('Пробежать мимо белого гаража к зелёному вольеру и поприветствовать Байкала', [
        go('Пробежать мимо белого кирпичного гаража', 'garage'),
        talk('Поприветствовать Байкала', 'baikal', 'volier', ['Байкал: Здорово, малой! Мне уже 7 лет, такие морозы кости чуют.', 'Тёмка: Мяу! Держись, что-нибудь придумаем.'])
      ]),
      multi('Вернуться в прихожую, спуститься в котельную и погреться у белого котла', [
        go('Пройти через прихожую', 'hall'),
        go('Спуститься на 2 ступеньки в котельную', 'boiler'),
        wait('Погреться у белого электрического котла', 'boiler', 4, { warm: true })
      ])
    ]],
    ['Тайник за дверью котельной', [
      talk('Узнать от Бармалея, что еды почти нет, а Байкал мёрзнет', 'barmaley', 'kitchen', ['Бармалей: Миска пустая, а Байкал в вольере дрожит!', 'Тёмка: В котельной за дверью есть полка. Проверю.']),
      use('Найти тёплую старую фуфайку на полке за дверью котельной', 'boilerDoor', 'Стащить фуфайку', { hold: 2, say: 'Тёмка: Скотч, инструменты… и ФУФАЙКА! Пахнет дедушкой.' }),
      multi('Забрать кастрюлю Байкала и наполнить её горячей кашей', [
        use('Взять пустую кастрюлю у стола-уголка', 'cornerTable', 'Взять кастрюлю'),
        use('Наполнить кашей из белой микроволновки', 'microwave', 'Подогреть кашу', { hold: 3, say: 'Дзынь! Каша горячая.' })
      ]),
      multi('Прорыть тоннель до вольера, утеплить будку и накормить пса', [
        use('Прокопать сугроб (жми E)', 'garage', 'Копать', { mash: 10 }),
        use('Утеплить будку фуфайкой', 'volier', 'Утеплить будку', { hold: 2.5 }),
        talk('Накормить Байкала', 'baikal', 'volier', ['Байкал: Каша! И тепло… Я этого не забуду, Тёмка.'])
      ])
    ]],
    ['Следствие ведут усатые', [
      multi('Заметить пропажу сушёных карасей', [
        use('Осмотреть диван', 'sofa', 'Обнюхать', { say: 'Тёмка: Связка карасей исчезла!' }),
        talk('Выслушать бабушку', 'grandma', 'kitchen', ['Бабушка: Бармалей! Опять твои усы?!', 'Бармалей: Это не я! Я только смотрел… долго.'])
      ]),
      multi('Пробраться мимо бабушки в «хату» и осмотреть крошки', [
        sneak('Проскользнуть в оранжевый коридор мимо бабушки', 'corridor', [['grandma', 'kitchen', 2]]),
        use('Крошки у деревца в горшке', 'pot', 'Осмотреть крошки', { say: 'Тёмка: Крошки и серая шерстинка…' }),
        use('Проверить стеклянную вазу', 'corridor', 'Заглянуть за вазу')
      ]),
      multi('Через гостиную в кобурок, открыть белую дверь и запрыгнуть на полку', [
        go('Пройти через гостиную', 'living'),
        go('Тёмный кобурок', 'kobur'),
        use('Открыть белую дверь в Туалет', 'toilet', 'Открыть дверь'),
        use('Запрыгнуть на 2-ярусную полку (Пробел)', 'toilet', 'Прыжок на полку', { jump: true })
      ]),
      multi('Посмотреть в смотровое окошко и выследить крысу', [
        use('Заглянуть в верхнее окошко в котельную', 'toilet', 'Заглянуть', { say: 'Тёмка: Вон она! Серая, с карасём в зубах!' }),
        hunt('Поймать крысу-воришку в котельной', 'boiler', 1, 'rat', { speed: 2.4 })
      ])
    ]],
    ['Котята в лабиринте сугробов', [
      talk('Узнать от Ириски, что котята выбежали на мороз', 'iriska', 'kitchen', ['Ириска: Мишка и Бантик убежали! Им всего по два месяца!', 'Тёмка: Они же родились 2 ноября… Бегу!']),
      use('Найти серого Мишку в сугробе у грядок клубники', 'strawberry', 'Раскопать сугроб', { mash: 6, show: 'mishka', say: 'Мишка: Пи-и! Я искал клубнику…' }),
      meow('Выманить Бантик из-под арочного парника (M — мяу)', 'greenhouse', 3, { show: 'bantik', say: 'Бантик: Мяу-мяу! Я тут!' }),
      lead('Провести обоих малышей на оранжевый диван', ['mishka', 'bantik'], 'greenhouse', 'sofa')
    ]],
    ['Операция: Подполье', [
      multi('Объединиться с Бармалеем, отодвинуть ковёр и открыть люк', [
        talk('Позвать Бармалея', 'barmaley', 'kitchen', ['Бармалей: Крысы в подполе? Я с тобой!']),
        use('Отодвинуть центральный ковёр', 'carpet', 'Тянуть ковёр', { mash: 7 }),
        use('Открыть люк в Подвал №1', 'carpet', 'Открыть люк', { hold: 2 })
      ]),
      multi('Пробраться через лабиринт банок с солениями', [
        go('Огурцы слева', 'cellar1'), go('Помидоры за поворотом', 'cellarJars'), go('Дальняя полка с вареньем', 'cellarDeep')
      ]),
      fight('Победить 6 крыс-налётчиков (F — лапа, прыжок сверху)', 'cellarJars', rats(6), { allies: ['barmaley'] }),
      use('Вернуть связку карасей на кухню', 'kitchen', 'Отдать карасей', { cut: 'praise' })
    ]],
    ['Шифр старого погреба', [
      talk('Поговорить с Байкалом о тайнике', 'baikal', 'volier', ['Байкал: Под снегом между гаражами есть второй подвал.', 'Байкал: Там старые кости… и что-то золотое блестит.']),
      use('Отыскать вход в Подвал №2 между гаражами', 'cellar2', 'Разгрести снег', { mash: 9 }),
      multi('Сдвинуть ящики и собрать 5 Золотых рыбок', [
        herd('Отодвинуть старые ящики в сторону', 'cellar2', 'oldGarage', 3, 'crate'),
        collect('Собрать Золотых рыбок', 'cellar2', 5, 'fish')
      ]),
      go('Выбраться наружу', 'yard')
    ]],
    ['Голос из прошлого на чердаке СССР', [
      multi('Забраться по шкафу на Ретро-чердак', [
        go('Тёмный кобурок', 'kobur'),
        use('Прыгнуть по шкафу в верхний лаз (Пробел)', 'kobur', 'Лезть в лаз', { jump: true }),
        go('Ретро-чердак СССР', 'attic')
      ]),
      multi('Покрутить ручку радиоприёмника и осмотреть плакаты', [
        use('Крутить ручку лампового радио (E несколько раз)', 'attic', 'Крутить ручку', { mash: 8, say: 'Радио: …передаём сигналы точного времени… шшш… берегите друг друга…' }),
        use('Осмотреть плакаты и чемоданы', 'attic', 'Осмотреть плакаты', { say: 'Тёмка: «Мир! Труд! Май!» А в чемодане пахнет нафталином.' })
      ]),
      hunt('Поймать 4 чердачных мышей', 'attic', 4, 'mouse'),
      multi('Спустить коробку с советскими игрушками в гостиную', [
        use('Подтолкнуть коробку к лазу', 'attic', 'Толкать коробку', { mash: 6 }),
        go('Донести коробку в гостиную', 'living', { carry: 'box' })
      ])
    ]],
    ['Тропа над головой Бурана', [
      use('Взобраться по обледенелой Гигантской Берёзе', 'birch', 'Лезть вверх', { mash: 10 }),
      sneak('Пройти по ветвям на соседский участок, пока Буран спит', 'neighbor', [['buran', 'doghouse', 1.8, true]]),
      sneak('Утащить связку сосисок из коптильни', 'smokehouse', [['buran', 'doghouse', 1.8, true]], { steal: true, grab: 'Стащить сосиски' }),
      multi('Вернуться по кроне берёзы', [go('Ветви берёзы', 'birch'), go('Спуститься в свой двор', 'yard')])
    ]],
    ['Ночной штурм курятника', [
      multi('Услышать кудахтанье и заметить банду', [
        go('Подбежать к бревенчатому курятнику', 'coop', { say: 'Куры: КО-КО-КО!!!' }),
        use('Выследить банду', 'coop', 'Всмотреться', { say: 'Шрам: Ну что, домашние, курочек охраняете?' })
      ]),
      multi('Позвать Бармалея и занять крышу старого гаража', [
        talk('Позвать Бармалея', 'barmaley', 'kitchen', ['Бармалей: Шрам? Клык? Бочка? Сейчас получат!']),
        use('Запрыгнуть на крышу старого гаража (Пробел)', 'oldGarage', 'Запрыгнуть', { jump: true })
      ]),
      fight('Командная схватка с бандитами', 'coop', gang(), { allies: ['barmaley'] }),
      herd('Вышвырнуть банду за забор', 'coop', 'fence', 3, 'thug')
    ]],
    ['Трон Крысиного Короля', [
      go('Спуститься в дальний туннель за мешками картошки', 'cellarDeep'),
      fight('Прорваться сквозь охрану крыс', 'cellarJars', rats(5, 3)),
      fight('Дуэль с Крысиным Королём', 'cellarDeep', [{ kind: 'king', name: 'Крысиный Король', hp: 18, dmg: 13, speed: 1.6 }], { intro: 'boss', cut: 'bossDown' }),
      multi('Завалить крысиный лаз и отогреться', [
        use('Завалить лаз мешками', 'cellarDeep', 'Толкать мешки', { mash: 10 }),
        wait('Отогреться у белого котла', 'boiler', 4, { warm: true })
      ])
    ]],
    ['Жаркий пар и ледяной ветер', [
      follow('Проскользнуть за бабушкой к бане (держись позади)', 'grandma', 'veranda', 'banya'),
      hunt('Поймать 3 мышей в предбаннике', 'banya', 3, 'mouse'),
      wait('Забраться на горячий полок и прогреться до 100%', 'banyaIn', 6, { warm: true }),
      multi('Найти Мишку у забора и вернуть Ириске', [
        meow('Позвать Мишку (M)', 'fence', 2, { show: 'mishka', say: 'Мишка: Я тут! Лапки замёрзли…' }),
        lead('Отвести Мишку к Ириске', ['mishka'], 'fence', 'kitchen')
      ])
    ]],
    ['Зимний десант: Ёлка и гостья из Минска', [
      go('Услышать машины и выбежать к воротам (25–26 декабря)', 'gate', { cut: 'arrival', say: 'Би-бип! Приехали!' }),
      guard('Отгонять котят от нижних веток ёлки', 'living', ['mishka', 'bantik'], 30, { tree: true }),
      collect('Поймать в прыжке падающие стеклянные шары', 'living', 5, 'ball', { jump: true }),
      multi('Поговорить с ребятами и увести котят спать', [
        talk('Алина', 'alina', 'living', ['Алина: Я читаю детектив с iPhone 13. Виновник всегда тот, кто меньше всех мяукает!']),
        talk('Денис', 'denis', 'living', ['Денис: Тёмка, ёлка — огонь. Только не роняйте.']),
        talk('Полина', 'polina', 'living', ['Полина: Это Тося, моя такса. Ей три года, мы из Минска!', 'Тося: ГАВ!']),
        lead('Увести котят спать на кухню', ['mishka', 'bantik'], 'living', 'sofa')
      ])
    ]],
    ['Оранжевый поводок и короткое замыкание', [
      use('Заметить, что Бармалей подкрадывается к гирлянде Валеры', 'living', 'Приглядеться', { show: 'barmaley', say: 'Тёмка: Нет! Не грызи провода!' }),
      sneak('Стащить клубок из коробки в бабушкиной спальне за зелёными шторами', 'grandmaRoom', [['grandma', 'living', 1.8]], { grab: 'Взять клубок' }),
      multi('Отвлечь брата и пройти мимо Тоси', [
        use('Бросить клубок Бармалею', 'living', 'Катнуть клубок', { say: 'Бармалей: КЛУБОК!!!' }),
        sneak('Дождись, пока Полина уйдёт в комнату Ирины, и проходи', 'hallCloset', [['tosya', 'radiator', 2.3]], { polina: true })
      ]),
      multi('Заманить Бармалея в кобурок и включить пылесос', [
        lead('Увести Бармалея в тёмный кобурок', ['barmaley'], 'living', 'kobur'),
        use('Включить пылесос у пустой клетки', 'kobur', 'Нажать кнопку', { say: 'ВЖЖЖЖЖ! Бармалей: АААА! Больше никогда не трону гирлянду!' })
      ])
    ]],
    ['Похищение из холодильника 1.85 м', [
      multi('Пробраться в спальню Ирины и поговорить с Ириской', [
        go('Войти в спальню Ирины', 'irinaRoom', { show: 'polina' }),
        talk('Ириска у пыльного стола-книжки с пауками', 'iriska', 'irinaRoom', ['Ириска: В мисках опять пусто. В холодильнике есть буженина.', 'Тёмка: Дождусь, когда кухня опустеет.'])
      ]),
      wait('Затаись, пока Вероника, Ира и бабушка уйдут в котельную', 'corridor', 10, { leaving: ['veronika', 'ira', 'grandma'] }),
      use('Открыть холодильник 1.85 м и достать буженину', 'fridge', 'Тянуть дверцу', { mash: 8, say: 'Тёмка: Есть! Ароматный кусок буженины!' }),
      multi('Донести добычу и спрятаться в коричневом шкафу', [
        sneak('Незаметно донести буженину Ириске', 'irinaRoom', [['ira', 'corridor', 2]], { steal: true }),
        wait('Спрятаться в большом коричневом шкафу', 'irinaRoom', 5)
      ])
    ]],
    ['Книга по психологии для Дениса', [
      talk('Поговорить с Денисом (8 класс)', 'denis', 'living', ['Денис: Хочу научиться «читать людей».', 'Денис: Жду книгу по психологии на Новый год…', 'Тёмка: Мр? (Читать людей? Я это умею с рождения.)']),
      multi('Найти подарочную книгу в спальне Дениса и Вероники', [
        go('Проскочить мимо тёмного бабушкиного костюма', 'corridor'),
        use('Найти книгу на полке за белой дверью', 'denisRoom', 'Обыскать полку', { hold: 3, show: 'barmaley' })
      ]),
      lure('Отвлекай Бармалея игрушкой, пока он не отстанет от обложки', 'barmaley', 'denisRoom', { dur: 6 }),
      sneak('Выскользнуть на кухню мимо бабушки у горшков', 'kitchen', [['grandma', 'pot', 2]])
    ]],
    ['Детектив Алины и запретные горшки', [
      talk('Узнать от Алины о рассыпанной земле', 'alina', 'living', ['Алина: Улика номер один: земля из горшка с деревцем. Следы — кошачьи!']),
      collect('Замести следы лап у горшка', 'pot', 7, 'paw', { time: 40 }),
      multi('Спрятать Бармалея и Ириску', [
        lead('Увести Ириску под стол-книжку с пауками', ['iriska'], 'corridor', 'irinaRoom'),
        lead('Увести Бармалея в коричневый шкаф', ['barmaley'], 'corridor', 'irinaRoom')
      ]),
      talk('Выйти на кухню с невинным видом', 'alina', 'kitchen', ['Алина: Хм… Алиби есть. Держи вкусняшку, подозреваемый.', 'Тёмка: Муррр.'], { treat: true })
    ]],
    ['Дуэль на льду бассейна-восьмёрки', [
      multi('Услышать лай Байкала и Тоси (30 декабря)', [
        go('Прислушаться в прихожей', 'hall', { say: 'Тося: Гав-гав-гав!' }),
        use('Узнать у Байкала, что случилось', 'volier', 'Слушать', { show: 'baikal', say: 'Байкал: РРР! Банда Шрама на бассейне!' })
      ]),
      go('Встретить банду на замёрзшем бассейне', 'pool', { cut: 'standoff' }),
      fight('Победить Шрама, Клыка и Бочку вместе с семьёй', 'pool', gang(), { allies: ['barmaley', 'iriska'] }),
      herd('Выгнать врагов за забор', 'pool', 'fence', 3, 'thug')
    ]],
    ['Ревизия игрушек и медведя (31 декабря, 17:00)', [
      collect('Собрать игрушки по длинному оранжевому коридору', 'corridor', 7, 'toy', { spread: 4 }),
      herd('Загнать красно-жёлто-синего медведя в угол универсальной комнаты', 'living', 'universal', 1, 'bear'),
      multi('Спрятать фантики под диван в зале', [
        collect('Собрать фантики', 'living', 4, 'wrapper'),
        use('Засунуть фантики под диван', 'living', 'Затолкать под диван', { mash: 5 })
      ]),
      go('Успеть на кухню до прихода бабушки', 'kitchen', { time: 30, say: 'Бабушка: Вот молодцы. Парное молочко всей кошачьей семье!', treat: true })
    ]],
    ['Кортеж у ворот (31 декабря, 20:00)', [
      multi('Проскользнуть мимо Тоси и выбежать к воротам', [
        sneak('Мимо Тоси (пока Полина в комнате Ирины)', 'veranda', [['tosya', 'radiator', 2.3]], { polina: true }),
        go('К воротам у белого гаража', 'gate')
      ]),
      talk('Встретить Виолетту и Сашу', 'violetta', 'gate', ['Виолетта: Тёмочка! Саша, смотри, это тот самый кот!', 'Саша: Боец. Одобряю.'], { intro: 'guests' }),
      lead('Проводить гостей в прихожую мимо белого шкафа с 4 шкафчиками', ['violetta', 'sasha'], 'gate', 'hallCloset', { say: 'Тося: Тяф! (вежливо)' }),
      multi('Пообщаться с гостями', [
        talk('Виолетта', 'violetta', 'hallCloset', ['Виолетта: Мне 26, а котиков люблю как в пять.']),
        talk('Саша', 'sasha', 'hallCloset', ['Саша: В армии такого рыжего дивана не было. И таких усатых часовых тоже.'])
      ])
    ]],
    ['Побег котят от тисканья (20:30)', [
      multi('Найти котят, которых носят по комнатам', [
        use('Найти Мишку у Дениса и Алины', 'living', 'Позвать Мишку', { show: 'mishka', say: 'Мишка: Меня обняли 40 раз!' }),
        use('Найти Бантик у Полины и Виолетты', 'universal', 'Позвать Бантик', { show: 'bantik', say: 'Бантик: Спасите!' })
      ]),
      multi('Отвлечь ребят лазерной указкой (Q)', [
        lure('Отвлеки Алину на кухне', 'alina', 'kitchen', { dur: 4, grant: 'laser' }),
        lure('Уведи Полину подальше от Тоси', 'polina', 'living', { dur: 4, grant: 'laser' })
      ]),
      lead('Провести котят в тёплую котельную', ['mishka', 'bantik'], 'living', 'boiler'),
      multi('Уложить малышей рядом с Ириской и Бармалеем', [
        use('Помурлыкать колыбельную', 'boiler', 'Мурлыкать', { hold: 4, show: 'iriska', say: 'Ириска: Спят. Ты настоящий старший брат.' })
      ])
    ]],
    ['Охрана новогодних салатов (21:00)', [
      use('Перехватить Бармалея у селёдки под шубой', 'sofa', 'Перехватить', { show: 'barmaley', say: 'Бармалей: Я только понюхать шубу!' }),
      multi('Достать игрушку и отвлечь брата', [
        use('Взять игрушку с третьей полки гарнитура (Пробел)', 'microwave', 'Достать игрушку', { jump: true }),
        lure('Отвлекай Бармалея от салатов', 'barmaley', 'kitchen', { dur: 5 })
      ]),
      use('Проверить пустую кошачью миску', 'bowl', 'Проверить', { say: 'Бабушка: На, отнеси своему Байкалу рыбки.' }),
      multi('Отнести рыбу Байкалу мимо Тоси', [
        sneak('Пройти прихожую, пока Полина в зале', 'veranda', [['tosya', 'radiator', 2.2]], { polina: true }),
        talk('Положить рыбу в кастрюлю', 'baikal', 'volier', ['Байкал: С наступающим, малой!'])
      ])
    ]],
    ['Эскорт для запечённого гуся (21:30)', [
      follow('Проследить, как румяного гуся несут в Праздничный Зал', 'veronika', 'kitchen', 'hall2', { carry: 'goose' }),
      guard('Не пускай Ириску и Бармалея к раздвижному столу', 'hall2', ['iriska', 'barmaley'], 25),
      multi('Выманить их на кухню мышкой или пищалкой (H / G)', [
        lure('Выманить Бармалея', 'barmaley', 'kitchen', { dur: 3, grant: 'squeaker' }),
        lure('Выманить Ириску', 'iriska', 'kitchen', { dur: 3, grant: 'squeaker' })
      ]),
      use('Убедиться, что гости сели за стол', 'hall2', 'Заглянуть', { say: 'Валера: Ну, рассаживаемся!' })
    ]],
    ['Подпольный банкет (22:00)', [
      sneak('Прокрасться в Большой Праздничный Зал', 'hall2', [['grandma', 'living', 2]]),
      multi('Пообщаться с гостями под столом', [
        talk('Дети на диванчике', 'alina', 'hall2', ['Алина: (шёпотом) Денис, под столом кто-то усатый.', 'Полина: Только Тосе не говори!']),
        talk('Взрослые напротив', 'violetta', 'hall2', ['Виолетта: Саш, он трётся о мою ногу!', 'Саша: Разведка противника.']),
        talk('Бабушка и Валера по торцам', 'valera', 'hall2', ['Валера: Ешь, пока бабушка не видит.'])
      ]),
      collect('Собрать 5 кусочков колбасы и сыра', 'hall2', 5, 'food'),
      multi('Разделить добычу', [
        use('Поделиться с Ириской, Бармалеем и котятами', 'kitchen', 'Разделить', { hold: 2, show: 'iriska' }),
        talk('Долю Байкалу', 'baikal', 'volier', ['Байкал: Колбаса! Праздник!']),
        talk('Долю Тосе (Полина за столом)', 'tosya', 'radiator', ['Тося: …тяф. Ладно. Мир, рыжий диван.'])
      ])
    ]],
    ['Оранжевый слалом (22:30)', [
      go('Заметить котят, уронивших мандарины', 'hall2', { say: 'БАХ! Шесть мандаринов покатились по залу!', show: 'mishka' }),
      herd('Загнать 6 мандаринов под диван у телевизора с приставкой', 'hall2', 'tv', 6, 'orange'),
      lead('Вывести котят на кухню', ['mishka', 'bantik'], 'hall2', 'kitchen'),
      use('Уложить малышей на оранжевый диван', 'sofa', 'Укрыть хвостом', { hold: 3 })
    ]],
    ['Конфетный детектив (22:50)', [
      go('Заглянуть в Ванну к стиральной машине', 'bathroom'),
      use('Найти Бармалея у оранжево-белой полки', 'bathroom', 'Заглянуть за машинку', { show: 'barmaley', say: 'Бармалей: Это не конфета. Это… улика. Шоколадная.' }),
      multi('Отобрать фантик и выбросить в кобурке', [
        use('Отобрать фантик', 'bathroom', 'Выхватить', { mash: 6 }),
        use('Выбросить в кобурке', 'kobur', 'Выбросить', { carry: 'wrapper' })
      ]),
      lead('Вывести брата на кухню мимо бабушки', ['barmaley'], 'bathroom', 'kitchen', { watch: [['grandma', 'corridor', 1.8]] })
    ]],
    ['Военная разведка у вольера (23:15)', [
      follow('Выйти за Сашей и Валерой с праздничным мясом', 'sasha', 'veranda', 'volier', { extra: 'valera' }),
      use('Заметить лису у забора', 'fence', 'Всмотреться', { show: 'fox', say: 'Тёмка: Лиса крадётся к курятнику!' }),
      meow('Поднять тревогу (M)', 'coop', 4, { say: 'Байкал: ГАВ! Саша: Вижу цель!' }),
      herd('Вместе с Байкалом и Сашей гнать лису в лес', 'coop', 'forest', 1, 'fox', { helpers: ['baikal', 'sasha'] })
    ]],
    ['Огни в небе и следы на снегу (23:55)', [
      go('Выйти во двор на салют', 'yard', { cut: 'fireworks' }),
      go('Увидеть, как котята выбегают мимо лающей Тоси', 'veranda', { say: 'Тося: ГАВ! Мишка и Бантик юркнули в сугробы!' }),
      { k: 'track', text: 'За 2 минуты найти по следам Мишку (парник), затем Бантик (поленница)', time: 120, trails: [['veranda', 'greenhouse', 'mishka'], ['greenhouse', 'woodpile', 'bantik']] },
      lead('Занести малышей в дом до курантов', ['mishka', 'bantik'], 'woodpile', 'hall')
    ]],
    ['Перемирие под ветвями Берёзы (23:58)', [
      go('Выглянуть на веранду: у забора Буран и Шрам', 'veranda', { show: 'shram', say: 'Буран и Шрам молча смотрят на салют.' }),
      multi('Передать сосиски через лаз в знак перемирия', [
        talk('Бурану', 'buran', 'fence', ['Буран: Гуф… Сосиска. Ладно, сосед. До весны — мир.']),
        talk('Шраму', 'shram', 'fence', ['Шрам: Не думай, что мы друзья… но спасибо.'])
      ]),
      multi('Угостить Тосю и отряхнуть лапы', [
        talk('Угостить Тосю', 'tosya', 'radiator', ['Тося: *хрум* Ты ничего, рыжедиванный.']),
        use('Отряхнуть лапы', 'hall', 'Отряхнуться', { mash: 5 })
      ]),
      go('Успеть в Зал к бою курантов', 'hall2', { time: 40 })
    ]],
    ['Полночь в Большом Зале (00:00)', [
      go('Забежать в Зал под бой курантов', 'hall2', { cut: 'toast' }),
      multi('Потереться о ноги всей семьи (E)', [['grandma', 'Бабушка: С Новым годом, усатые. Сегодня можно!'], ['denis', 'Денис: Книга — супер. Я читаю тебя: хочешь колбасу.'], ['alina', 'Алина: Сфоткаю на iPhone 13!'], ['polina', 'Полина: С Новым годом, Тёмка!'], ['violetta', 'Виолетта: Мур-мур тебе!'], ['sasha', 'Саша: Служу кошачьему Отечеству!']].map(function (p) {
        return use('Потереться: ' + CH[p[0]][0], 'hall2', 'Потереться', { npc: p[0], say: p[1] });
      })),
      follow('Проводить бабушку за блюдом с рыбой и сметаной', 'grandma', 'hall2', 'kitchen'),
      meow('Созвать всю кошачью семью на пир (M)', 'kitchen', 4, { show: 'iriska', say: 'Вся семья бежит к блюду!' })
    ]],
    ['Тень Босса: Встреча с Отцом (00:15)', [
      multi('Собрать семью у праздничного блюда', [
        lead('Привести Ириску', ['iriska'], 'sofa', 'bowl'),
        lead('Привести Бармалея', ['barmaley'], 'living', 'bowl'),
        lead('Привести котят', ['mishka', 'bantik'], 'boiler', 'bowl')
      ]),
      multi('Заметить силуэт у Берёзы и выйти на веранду', [
        use('Посмотреть в окно', 'kitchen', 'Всмотреться', { say: 'Тёмка: Кто это у Гигантской Берёзы?..' }),
        go('Выйти на заснеженную веранду', 'veranda')
      ]),
      { k: 'father', text: 'Встретить таинственного кота и поговорить с ним', at: 'veranda' },
      go('Финал: шагнуть навстречу салюту', 'yard', { cut: 'finale' })
    ]]
  ];

  /* ===================== БАЗОВЫЕ УТИЛИТЫ ===================== */
  function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function flat(a, b) { var x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); }
  function player() { var p = G.player; return p.isObject3D ? p : (p.mesh || p.group || p.object || p.model || p); }
  function ppos() { return player().position; }
  function S() { return G.state; }
  function has(id) { return !!M.inv[id] || M.loan === id; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function toVec(r) {
    if (!r) return null;
    if (Array.isArray(r)) return V(r[0], 0, r.length > 2 ? r[2] : r[1]);
    if (r.isBox3) return r.getCenter(V());
    if (typeof r.x === 'number' && typeof r.z === 'number') return V(r.x, r.y || 0, r.z);
    if (typeof r.minX === 'number') return V((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2);
    if (r.center) return toVec(r.center);
    if (r.position) return toVec(r.position);
    if (r.min && r.max) return V((r.min.x + r.max.x) / 2, 0, (r.min.z + r.max.z) / 2);
    return null;
  }
  function findRoom(aliases) {
    var R = G.rooms; if (!R) return null;
    var list = aliases.toLowerCase().split(' ');
    var keysR = Object.keys(R);
    for (var i = 0; i < list.length; i++) {
      for (var j = 0; j < keysR.length; j++) {
        var r = R[keysR[j]];
        var name = String((r && (r.id || r.key || r.name)) || keysR[j]).toLowerCase();
        if (name === list[i] || keysR[j].toLowerCase() === list[i]) return toVec(r);
      }
    }
    return null;
  }
  function loc(key) {
    if (key && key.isVector3) return key.clone();
    var o = (G.missionPoints || {})[key];
    var v = o && toVec(o);
    if (!v) {
      var d = P[key] || P.kitchen;
      var room = findRoom(d[0]);
      v = room ? room.add(V(d[1][0], 0, d[1][1])) : V(d[2][0], 0, d[2][1]);
    }
    v.y = o && o.y !== undefined ? o.y : (groundY || 0);
    return v;
  }

  function subtitle(text, sec) {
    if (typeof G.showSubtitle === 'function') { G.showSubtitle(text, (sec || 3.5) * 1000); return; }
    var el = document.getElementById('kf-sub');
    if (!el) {
      el = document.createElement('div'); el.id = 'kf-sub';
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:80vw;background:rgba(15,23,42,.85);color:#fff;padding:8px 14px;border-radius:10px;font:14px sans-serif;z-index:60;pointer-events:none';
      document.body.appendChild(el);
    }
    el.textContent = text; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = 'none'; }, (sec || 3.5) * 1000);
  }
  function hint(text) { if (msgCool <= 0) { subtitle(text, 2.5); msgCool = 2.8; } }

  function save() {
    S().missions = M; saveRef = M; S().goldFish = M.fish;
    try { localStorage.setItem('koshach2_missions', JSON.stringify(M)); } catch (e) { /* приватный режим */ }
    if (typeof G.saveGame === 'function') { try { G.saveGame('missions'); } catch (e) { console.warn(e); } }
  }
  function addFish(n) { M.fish += n; S().goldFish = M.fish; }
  function stat(names, value) {
    var found = false;
    names.forEach(function (n) { if (typeof S()[n] === 'number') { S()[n] = value; found = true; } });
    if (!found) S()[names[0]] = value;
  }
  function getHP() { var s = S(); return typeof s.health === 'number' ? s.health : (typeof s.hp === 'number' ? s.hp : 100); }
  function setHP(v) { stat(['health', 'hp'], Math.max(0, Math.min(100, v))); }

  /* ===================== 3D-МОДЕЛИ ===================== */
  function mat(c, glow) { return new T.MeshLambertMaterial({ color: c, emissive: glow ? c : 0x000000, emissiveIntensity: glow ? 0.55 : 0 }); }
  function mesh(geo, c, x, y, z, parent, glow) { var m = new T.Mesh(geo, mat(c, glow)); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
  function box(w, h, d, c, x, y, z, p, g) { return mesh(new T.BoxGeometry(w, h, d), c, x, y, z, p, g); }
  function ball(r, c, x, y, z, p, g) { return mesh(new T.SphereGeometry(r, 12, 9), c, x, y, z, p, g); }
  function cone(r, h, c, x, y, z, p, g) { return mesh(new T.ConeGeometry(r, h, 10), c, x, y, z, p, g); }

  function label(text, y) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var c = cv.getContext && cv.getContext('2d');
    if (c) {
      c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.lineWidth = 6;
      c.strokeStyle = '#0f172a'; c.strokeText(text, 128, 42); c.fillStyle = '#fff'; c.fillText(text, 128, 42);
    }
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
    s.scale.set(1.1, 0.28, 1); s.position.y = y; return s;
  }

  // Все модели смотрят в +Z, начало координат — у пола
  function makeChar(id) {
    var d = CH[id], type = d[1], col = d[2], g = new T.Group(), body = new T.Group(); g.add(body);
    if (type === 'human') {
      var h = d[3];
      box(0.14, h * 0.42, 0.16, 0x27324a, -0.11, h * 0.21, 0, body);
      box(0.14, h * 0.42, 0.16, 0x27324a, 0.11, h * 0.21, 0, body);
      box(0.44, h * 0.36, 0.26, col, 0, h * 0.6, 0, body);
      ball(0.17, 0xf1c7a5, 0, h * 0.87, 0, body);
      var hair = id === 'grandma' ? 0xd7d7dc : (id === 'sasha' ? 0x3a2a1a : 0x6a3f22);
      ball(0.18, hair, 0, h * 0.91, -0.04, body);
      ball(0.025, 0x111111, -0.06, h * 0.88, 0.16, body); ball(0.025, 0x111111, 0.06, h * 0.88, 0.16, body);
      g.add(label(d[0], h + 0.25));
    } else {
      var dog = type === 'dog', dk = type === 'dachs';
      box(0.3, 0.26, dk ? 0.85 : 0.55, col, 0, dk ? 0.22 : 0.33, 0, body);
      var hz = dk ? 0.52 : 0.36, hy = dk ? 0.4 : 0.55;
      ball(0.19, col, 0, hy, hz, body);
      var legH = dk ? 0.12 : 0.22;
      [[-0.1, 0.18], [0.1, 0.18], [-0.1, -0.18], [0.1, -0.18]].forEach(function (l) { box(0.08, legH, 0.08, col, l[0], legH / 2, l[1] * (dk ? 1.8 : 1), body); });
      if (dog || dk) {
        box(0.12, 0.1, 0.16, col, 0, hy - 0.05, hz + 0.19, body); ball(0.035, 0x111111, 0, hy - 0.02, hz + 0.28, body);
        box(0.07, 0.2, 0.1, col, -0.18, hy, hz, body); box(0.07, 0.2, 0.1, col, 0.18, hy, hz, body);
      } else {
        cone(0.07, 0.14, col, -0.11, hy + 0.19, hz, body); cone(0.07, 0.14, col, 0.11, hy + 0.19, hz, body);
      }
      var eye = id === 'father' ? 0xffc21a : 0x7ee06a;
      ball(0.03, eye, -0.07, hy + 0.03, hz + 0.17, body, true); ball(0.03, eye, 0.07, hy + 0.03, hz + 0.17, body, true);
      var tail = box(0.07, 0.07, 0.42, col, 0, dk ? 0.3 : 0.5, dk ? -0.6 : -0.42, body); tail.rotation.x = 0.7;
      if (id === 'father') {
        ball(0.24, col, 0, 0.42, 0.18, body); ball(0.19, col, -0.16, 0.4, 0.1, body); ball(0.19, col, 0.16, 0.4, 0.1, body);
        ball(0.15, col, 0, 0.45, -0.2, body);
        var scar = box(0.022, 0.16, 0.02, 0xff8f8f, 0.09, hy + 0.05, hz + 0.19, body, true); scar.rotation.z = 0.45;
      }
      if (id === 'shram') box(0.02, 0.14, 0.02, 0xffa0a0, -0.08, hy + 0.04, hz + 0.19, body);
      g.scale.setScalar(d[3]);
      g.add(label(d[0], 1.02));
    }
    g.userData.kfBody = body; g.userData.kfId = id;
    return g;
  }

  function makeItem(kind) {
    var g = new T.Group();
    if (kind === 'fish') { var b = ball(0.16, 0xffc933, 0, 0.25, 0, g, true); b.scale.set(0.55, 0.8, 1.4); var t = cone(0.11, 0.18, 0xffa000, 0, 0.25, -0.28, g, true); t.rotation.x = Math.PI / 2; }
    else if (kind === 'rat' || kind === 'mouse' || kind === 'king') {
      var c = kind === 'mouse' ? 0xb9b9c2 : 0x5d5550, r = ball(0.15, c, 0, 0.15, 0, g); r.scale.z = 1.6;
      ball(0.08, c, 0, 0.19, 0.27, g); ball(0.05, 0xf29cab, -0.07, 0.28, 0.25, g); ball(0.05, 0xf29cab, 0.07, 0.28, 0.25, g);
      box(0.025, 0.025, 0.36, 0xf29cab, 0, 0.1, -0.38, g);
      ball(0.022, 0xff2a2a, -0.04, 0.21, 0.34, g, true); ball(0.022, 0xff2a2a, 0.04, 0.21, 0.34, g, true);
      if (kind === 'king') { g.scale.setScalar(2.8); cone(0.1, 0.14, 0xffd21f, 0, 0.36, 0.24, g, true); box(0.3, 0.05, 0.3, 0x8b1e3f, 0, 0.3, -0.06, g); }
    }
    else if (kind === 'ball') { ball(0.15, [0xff3b6b, 0x35c6ff, 0x8cff5a, 0xffd23f][Math.random() * 4 | 0], 0, 0.15, 0, g, true); cone(0.04, 0.07, 0xdddddd, 0, 0.32, 0, g); }
    else if (kind === 'orange') { ball(0.14, 0xff8a00, 0, 0.14, 0, g); box(0.06, 0.02, 0.1, 0x2f8f3a, 0, 0.29, 0, g); }
    else if (kind === 'crate') box(0.55, 0.5, 0.55, 0x9b6b3a, 0, 0.25, 0, g);
    else if (kind === 'box') { box(0.5, 0.35, 0.4, 0xb0895c, 0, 0.18, 0, g); ball(0.1, 0xff3355, 0.1, 0.4, 0, g, true); ball(0.09, 0x33aaff, -0.12, 0.4, 0, g, true); }
    else if (kind === 'goose') { var gb = ball(0.22, 0xc9772e, 0, 0.1, 0, g); gb.scale.set(1.3, 0.8, 1); box(0.62, 0.04, 0.45, 0xeeeeee, 0, -0.08, 0, g); }
    else if (kind === 'bear') { ball(0.25, 0xd93b3b, 0, 0.27, 0, g); ball(0.18, 0xf2c037, 0, 0.62, 0, g); ball(0.07, 0x2b62c9, -0.14, 0.77, 0, g); ball(0.07, 0x2b62c9, 0.14, 0.77, 0, g); ball(0.1, 0x2b62c9, -0.24, 0.2, 0.1, g); ball(0.1, 0x2b62c9, 0.24, 0.2, 0.1, g); }
    else if (kind === 'paw') { var q = mesh(new T.CircleGeometry(0.17, 12), 0x5a3a22, 0, 0.03, 0, g); q.rotation.x = -Math.PI / 2; }
    else if (kind === 'wrapper') { box(0.16, 0.05, 0.1, 0xc33bd1, 0, 0.08, 0, g, true); cone(0.06, 0.08, 0xf0d0ff, 0.13, 0.08, 0, g).rotation.z = Math.PI / 2; }
    else if (kind === 'food') { var f = Math.random() < 0.5; box(0.22, 0.08, 0.18, f ? 0xd4545a : 0xffd85a, 0, 0.08, 0, g, true); }
    else if (kind === 'toy') { box(0.18, 0.18, 0.18, [0xff5555, 0x55aaff, 0x66dd77, 0xffcc33][Math.random() * 4 | 0], 0, 0.1, 0, g); ball(0.07, 0xffffff, 0, 0.25, 0, g); }
    else ball(0.2, 0x999999, 0, 0.2, 0, g);
    return g;
  }

  /* ===================== АКТЁРЫ ===================== */
  function realNpc(id) {
    var N = G.npcs; if (!N) return null;
    var names = (id + ' ' + CH[id][0] + ' ' + CH[id][4]).toLowerCase().split(' ');
    var list = Array.isArray(N) ? N.map(function (n) { return ['', n]; }) : Object.keys(N).map(function (k) { return [k, N[k]]; });
    for (var i = 0; i < list.length; i++) {
      var n = list[i][1]; if (!n) continue;
      var o = n.isObject3D ? n : (n.mesh || n.group || n.object || n.model);
      if (!o || !o.position) continue;
      var u = o.userData || {};
      var nm = [list[i][0], n.id, n.name, n.key, u.id, u.name].filter(function (v) { return typeof v === 'string'; });
      for (var j = 0; j < nm.length; j++) if (names.indexOf(nm[j].toLowerCase()) >= 0) return o;
    }
    return null;
  }
  // Возвращает NPC основной игры или создаёт собственного на точке at
  function actor(id, at) {
    var real = realNpc(id);
    if (real) return real;
    if (!actors[id]) {
      var a = makeChar(id), p = loc(at || 'kitchen');
      a.position.copy(p).add(V(rnd(-0.7, 0.7), 0, rnd(-0.7, 0.7)));
      root.add(a); actors[id] = a;
    }
    return actors[id];
  }
  function place(id, at) { var a = actor(id, at); var p = loc(at); a.position.set(p.x + rnd(-0.4, 0.4), a.position.y, p.z + rnd(-0.4, 0.4)); return a; }
  function temp(obj) { root.add(obj); temps.push(obj); return obj; }
  function remove(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    obj.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    var i = temps.indexOf(obj); if (i >= 0) temps.splice(i, 1);
  }
  function walk(o, to, speed, dt) {
    var dx = to.x - o.position.x, dz = to.z - o.position.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.08) return true;
    var s = Math.min(d, speed * dt);
    o.position.x += dx / d * s; o.position.z += dz / d * s; o.rotation.y = Math.atan2(dx, dz);
    return false;
  }

  /* ===================== ОТВЛЕЧЕНИЕ ===================== */
  function addDistractor(type, pos, life, range) {
    var obj;
    if (type === 'laser') { obj = new T.Group(); ball(0.08, 0xff0000, 0, 0.05, 0, obj, true); obj.add(new T.PointLight(0xff0000, 1, 2)); }
    else { obj = makeItem('mouse'); if (type === 'squeaker') obj.scale.setScalar(1.3); }
    obj.position.copy(pos); root.add(obj);
    var d = { type: type, obj: obj, life: life, range: range, dir: rnd(0, 6.28), from: pos.clone(), t: 0 };
    distractors.push(d); return d;
  }
  function lureFor(o, human) {
    for (var i = 0; i < distractors.length; i++) {
      var d = distractors[i];
      if (d.type === 'squeaker' && human) continue;
      if (flat(d.obj.position, o.position) <= d.range) return d;
    }
    return null;
  }
  function forward() {
    var p = player(), v = V(0, 0, 1);
    var yaw = typeof G.player.yaw === 'number' ? G.player.yaw : null;
    if (yaw !== null) return V(-Math.sin(yaw), 0, -Math.cos(yaw));
    v.applyQuaternion(p.quaternion); v.y = 0; return v.normalize();
  }
  function useGadget(id) {
    if (!has(id)) { hint('Этой штуки пока нет — загляни в магазин [B].'); return; }
    var at = ppos().clone();
    if (id === 'laser') {
      var old = distractors.filter(function (d) { return d.type === 'laser'; })[0];
      if (old) { old.life = 0; return; }
      addDistractor('laser', at.add(forward().multiplyScalar(2.5)), 15, 9); subtitle('🔴 Красная точка заплясала по полу!', 2);
    } else if (id === 'squeaker') {
      if (distractors.some(function (d) { return d.type === 'squeaker'; })) return;
      addDistractor('squeaker', at.add(forward().multiplyScalar(4)), 7, 9); subtitle('🐭 ПИ-ПИ-ПИ!', 2);
    } else if (id === 'windmouse') {
      if (distractors.some(function (d) { return d.type === 'windmouse'; })) return;
      addDistractor('windmouse', at, 9, 10); subtitle('🛞 Заводная мышка побежала!', 2);
    }
  }
  function consume(id) {
    if (!(M.inv[id] > 0)) { hint('Расходника нет — купи в магазине [B].'); return; }
    M.inv[id]--;
    if (id === 'mint') { M.mintT = 40; stat(['stamina'], 100); subtitle('🌿 Новогодний энергетик! Прыжок усилен.', 3); setJump(1.35); }
    else { setHP(100); stat(['hunger', 'satiety'], 100); subtitle('🥛 Двойная сметана! Здоровье и сытость 100%.', 3); }
    save(); renderHud();
  }
  function setJump(mult) {
    var p = G.player;
    ['jumpPower', 'jumpForce', 'jumpVelocity', 'jumpStrength'].forEach(function (k) {
      if (typeof p[k] !== 'number') return;
      if (p['_kf_' + k] === undefined) p['_kf_' + k] = p[k];
      p[k] = p['_kf_' + k] * mult;
      S().nativeJump = true;
    });
  }

  /* ===================== ЗАДАЧИ ===================== */
  function newRun(spec) { return { t: spec, s: {}, objs: [], started: false }; }
  function own(R, obj) { R.objs.push(obj); return temp(obj); }
  function cleanup(R) { if (!R) return; if (R.sub) cleanup(R.sub); R.objs.forEach(remove); R.objs = []; if (M.loan === R.t.grant) M.loan = null; }

  function start(R) {
    var t = R.t, s = R.s, i;
    R.started = true; s.time = t.time || 0; s.progress = 0; s.fails = s.fails || 0;
    if (t.show) place(t.show, t.at || t.to);
    if (t.k === 'talk' && !realNpc(t.npc)) place(t.npc, t.at);
    if (t.k === 'use' && t.npc && !realNpc(t.npc)) place(t.npc, t.at);
    if (t.grant && !M.inv[t.grant] && !(t.grant === 'squeaker' && M.inv.windmouse)) { M.loan = t.grant; subtitle('🎁 Тебе временно выдали: ' + SHOP.filter(function (x) { return x[0] === t.grant; })[0][2], 3); }
    if (t.carry) { s.carry = own(R, makeItem(t.carry)); s.carry.scale.setScalar(0.7); }
    if (t.intro) playCine(t.intro);
    if (t.k === 'multi') { s.i = s.i || 0; R.sub = newRun(t.parts[s.i]); start(R.sub); }
    if (t.k === 'collect' || t.k === 'catch') {
      s.items = []; s.got = 0;
      for (i = 0; i < t.n; i++) {
        var it = own(R, makeItem(t.item)), sp = t.spread || 2.2;
        it.position.copy(loc(t.at)).add(V(rnd(-sp, sp) * (t.spread ? 0.4 : 1), 0, rnd(-sp, sp)));
        it.userData.dir = rnd(0, 6.28); it.userData.home = it.position.clone(); it.userData.base = it.position.y;
        s.items.push(it);
      }
    }
    if (t.k === 'fight') {
      s.foes = t.foes.map(function (f) {
        var m = own(R, CH[f.kind] ? makeChar(f.kind) : makeItem(f.kind));
        m.position.copy(loc(t.at)).add(V(rnd(-2.2, 2.2), 0, rnd(-2.2, 2.2)));
        return { m: m, d: f, hp: f.hp, cd: rnd(1, 2), flash: 0, size: m.scale.x };
      });
      (t.allies || []).forEach(function (a) { place(a, t.at); });
      s.allyCd = 2;
    }
    if (t.k === 'herd') {
      s.items = []; s.to = loc(t.to);
      var zone = own(R, new T.Group()); zone.position.copy(s.to);
      var zr = mesh(new T.RingGeometry(1.25, 1.5, 40), 0x39ff88, 0, 0.04, 0, zone, true); zr.rotation.x = -Math.PI / 2;
      var kinds = ['shram', 'klyk', 'bochka'];
      for (i = 0; i < t.n; i++) {
        var m = own(R, t.item === 'thug' ? makeChar(kinds[i % 3]) : (t.item === 'fox' ? makeChar('fox') : makeItem(t.item)));
        var a = loc(t.at), dir = s.to.clone().sub(a).normalize();
        m.position.copy(a).addScaledVector(dir, 1.5).add(V(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5)));
        for (var g2 = 0; g2 < 12 && flat(m.position, s.to) < 2.8; g2++) m.position.addScaledVector(dir, -0.5);
        s.items.push({ m: m, v: V(), done: false });
      }
      (t.helpers || []).forEach(function (h) { place(h, t.at); });
      if (t.item === 'fox' && actors.fox) { remove(actors.fox); delete actors.fox; }
    }
    if (t.k === 'guard') {
      s.left = t.dur;
      if (t.tree) { var tree = own(R, new T.Group()); tree.position.copy(loc(t.at)); cone(0.9, 1.1, 0x14663a, 0, 0.85, 0, tree); cone(0.65, 0.9, 0x1b7f48, 0, 1.55, 0, tree); cone(0.4, 0.7, 0x239457, 0, 2.15, 0, tree); ball(0.12, 0xffd93b, 0, 2.6, 0, tree, true); }
      s.who = t.who.map(function (id) { var a = actor(id, t.at); resetIntruder(a, t); return a; });
    }
    if (t.k === 'lead') {
      s.who = t.who.map(function (id) { return { a: place(id, t.from), join: false }; });
      s.watch = spawnWatch(t.watch, R);
    }
    if (t.k === 'sneak') {
      s.watch = spawnWatch(t.watch, R); s.origin = ppos().clone(); s.grace = 2;
      // точка отката не должна быть в поле зрения
      s.watch.forEach(function (w) {
        if (flat(s.origin, w.home) >= w.r + 1.8) return;
        var away = s.origin.clone().sub(w.home).setY(0);
        if (away.lengthSq() < 0.01) away.set(0, 0, 1);
        s.origin.copy(w.home).addScaledVector(away.normalize(), w.r + 1.8).setY(ppos().y);
      });
      if (t.polina) { s.pol = actor('polina', 'hall'); s.phase = 0; s.polT = 5; }
    }
    if (t.k === 'wait' && t.leaving) t.leaving.forEach(function (id, n) { place(id, 'kitchen').position.x += n * 0.5; });
    if (t.k === 'follow') {
      s.a = place(t.who, t.from); s.route = [loc(t.to)];
      if (t.extra) s.b = place(t.extra, t.from);
      if (t.carry) s.carry.userData.on = s.a;
      s.near = 0;
    }
    if (t.k === 'lure') s.a = place(t.who, t.at);
    if (t.k === 'track') startTrail(R, 0);
    if (t.k === 'father') { s.step = 0; spawnFather(); }
  }

  function spawnWatch(list, R) {
    return (list || []).map(function (w) {
      var a = place(w[0], w[1]), home = a.position.clone(), sleep = !!w[3];
      var g = new T.Group(); var ring = new T.Mesh(new T.RingGeometry(0.93, 1, 40), new T.MeshBasicMaterial({ color: 0xff3344, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring); temp(g);
      R.objs.push(g);
      return { id: w[0], a: a, home: home, r: w[2], sleep: sleep, ring: g, ph: rnd(0, 6) };
    });
  }
  // Возвращает true, если игрока заметили
  function updateWatch(list, dt, t, fails) {
    var spotted = false;
    list.forEach(function (w) {
      var human = CH[w.id][1] === 'human', d = lureFor(w.a, human);
      w.ph += dt;
      var r = w.r * (has('slippers') ? 0.35 : 1) * (t && t.steal && has('brooch') ? 0.6 : 1) * Math.max(0.55, 1 - (fails || 0) * 0.12);
      if (w.sleep) r *= (Math.sin(w.ph * 0.9) > 0.55 ? 1 : 0.5); // Буран ворочается во сне
      if (d) { walk(w.a, d.obj.position, 1.2, dt); r = 0; }
      else if (!w.sleep) walk(w.a, V(w.home.x + Math.sin(w.ph * 0.6) * 1.6, 0, w.home.z), 0.9, dt);
      w.ring.position.copy(w.a.position); w.ring.scale.setScalar(Math.max(0.001, r)); w.ring.visible = r > 0;
      if (r > 0 && flat(w.a.position, ppos()) < r) spotted = true;
    });
    return spotted;
  }
  function resetIntruder(a, t) { var p = loc(t.at), ang = rnd(0, 6.28); a.position.set(p.x + Math.cos(ang) * 4, a.position.y, p.z + Math.sin(ang) * 4); }

  function startTrail(R, n) {
    var t = R.t, s = R.s, tr = t.trails[n], a = loc(tr[0]), b = loc(tr[1]), len = Math.max(4, Math.round(flat(a, b) / 1.4));
    s.n = n; s.i = 0; s.prints = [];
    var side = V(b.z - a.z, 0, a.x - b.x).normalize();
    for (var i = 1; i <= len; i++) {
      var p = own(R, makeItem('paw')); p.children[0].material.color.set(0x3b82f6);
      p.position.lerpVectors(a, b, i / len).addScaledVector(side, i < len ? Math.sin(i * 1.7) * 0.6 : 0);
      p.visible = i <= 3; s.prints.push(p);
    }
    s.kit = place(tr[2], tr[1]); s.kit.position.copy(b);
  }

  function interactPrompt(label2) { cur.prompt = '[E] ' + label2; }
  function pressed(code) { return !!queue[code]; }

  // Возвращает true, когда задача выполнена
  function step(R, dt) {
    var t = R.t, s = R.s, me = ppos(), i, target;
    if (s.carry) {
      var holder = s.carry.userData.on || player();
      s.carry.position.copy(holder.position); s.carry.position.y += holder === player() ? 0.75 : 1.15;
    }
    if (t.time && t.k !== 'multi') {
      s.time -= dt;
      if (s.time <= 0) { subtitle('⏰ Не успел! Попробуем ещё раз.', 3); s.time = t.time; if (t.k === 'collect') { cleanup(R); start(R); } if (t.k === 'track') { cleanup(R); start(R); } }
    }
    switch (t.k) {
      case 'multi':
        if (step(R.sub, dt)) {
          finishPart(R.sub.t); cleanup(R.sub); s.i++;
          if (s.i >= t.parts.length) return true;
          R.sub = newRun(t.parts[s.i]); start(R.sub); renderHud();
        }
        return false;
      case 'go':
        cur.target = loc(t.at); return flat(me, cur.target) < (t.r || 1.6);
      case 'use': {
        target = t.npc ? actor(t.npc, t.at).position : loc(t.at); cur.target = target;
        if (flat(me, target) > 1.8) { s.progress = 0; return false; }
        if (t.jump) { cur.prompt = 'Пробел: ' + t.label; return pressed('Space') || (air && !wasAir) || pressed('KeyE'); }
        if (t.mash) {
          interactPrompt(t.label + ' (' + (s.progress | 0) + '/' + t.mash + ')');
          if (pressed('KeyE')) s.progress++;
          return s.progress >= t.mash;
        }
        if (t.hold) {
          if (keys.KeyE) s.progress += dt; else s.progress = Math.max(0, s.progress - dt);
          interactPrompt('Держи: ' + t.label + ' ' + Math.round(100 * s.progress / t.hold) + '%');
          return s.progress >= t.hold;
        }
        interactPrompt(t.label); return pressed('KeyE');
      }
      case 'talk': {
        target = actor(t.npc, t.at).position; cur.target = target;
        if (s.said) return true;
        if (flat(me, target) < 2) {
          interactPrompt('Поговорить: ' + CH[t.npc][0]);
          if (pressed('KeyE')) openDialog(t.lines.map(function (l) { return { text: l }; }), function () { s.said = true; });
        }
        return false;
      }
      case 'collect':
      case 'catch': {
        var best = 1e9;
        cur.target = null;
        for (i = 0; i < s.items.length; i++) {
          var it = s.items[i]; if (!it.visible) continue;
          if (t.k === 'catch') {
            var lr = lureFor(it, false), dist = flat(me, it.position), sp = (t.speed || 1.7);
            if (lr) walk(it, lr.obj.position, sp * 0.6, dt);
            else {
              var dir = dist < 2.5 ? Math.atan2(it.position.x - me.x, it.position.z - me.z) + Math.sin(performance.now() / 300 + i) * 0.9 : (it.userData.dir += rnd(-2, 2) * dt);
              var v = dist < 2.5 ? sp : 0.5;
              it.position.x += Math.sin(dir) * v * dt; it.position.z += Math.cos(dir) * v * dt; it.rotation.y = dir;
              var home = it.userData.home;
              if (flat(it.position, home) > 3.2) walk(it, home, sp * 1.6, dt);
            }
          } else if (t.item === 'ball') {
            // шары падают с ёлки и подпрыгивают
            it.userData.fall = (it.userData.fall || rnd(0, 3)) + dt;
            it.position.y = it.userData.base + Math.abs(Math.sin(it.userData.fall * 1.6)) * 0.9;
          } else it.rotation.y += dt * 2;
          var d = flat(me, it.position);
          var reach = d < 0.75 || (t.k === 'catch' && pressed('KeyF') && d < 1.5);
          if (reach && t.jump && !air && !keys.Space) { hint('Прыгай (Пробел), чтобы поймать!'); reach = false; }
          if (reach) {
            it.visible = false; s.got++; burst(it.position, 0xffe066);
            if (t.item === 'fish') addFish(1);
            renderHud();
          } else if (d < best) { best = d; cur.target = it.position; }
        }
        cur.count = s.got + '/' + t.n;
        return s.got >= t.n;
      }
      case 'fight': return stepFight(R, dt);
      case 'herd': {
        var left = 0; cur.target = null;
        s.items.forEach(function (o) {
          if (o.done) return;
          left++;
          var dd = flat(me, o.m.position), toGoal = s.to.clone().sub(o.m.position); toGoal.y = 0; toGoal.normalize();
          if (dd < 1.15 || (pressed('KeyF') && dd < 1.8)) {
            var push = o.m.position.clone().sub(me); push.y = 0; push.normalize().lerp(toGoal, 0.65).normalize();
            o.v.copy(push.multiplyScalar(pressed('KeyF') ? 6 : 3.4));
          }
          (t.helpers || []).forEach(function (h) {
            var a = actor(h, t.at), sp = h === 'baikal' && has('bone') ? 3 : 1.8;
            walk(a, o.m.position.clone().addScaledVector(toGoal, -1.1), sp, dt);
            if (flat(a.position, o.m.position) < 1.4) o.v.addScaledVector(toGoal, dt * 2.5);
          });
          o.m.position.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.pow(0.12, dt));
          if (o.v.lengthSq() > 0.05) o.m.rotation.y = Math.atan2(o.v.x, o.v.z);
          if (flat(o.m.position, s.to) < 1.5) { o.done = true; burst(o.m.position, 0x39ff88); if (t.item === 'thug' || t.item === 'fox') o.m.visible = false; }
          else cur.target = dd < 2.5 ? s.to : o.m.position;
        });
        cur.count = (t.n - left) + '/' + t.n;
        return left === 0;
      }
      case 'guard': {
        cur.target = loc(t.at);
        var center = cur.target, near = flat(me, center) < 7;
        if (near) s.left -= dt;
        s.who.forEach(function (a) {
          var lr2 = lureFor(a, false);
          walk(a, lr2 ? lr2.obj.position : center, 0.75, dt);
          if (flat(me, a.position) < 1 || (pressed('KeyF') && flat(me, a.position) < 1.8)) { resetIntruder(a, t); burst(a.position, 0xffffff); }
          else if (flat(a.position, center) < 0.6) { hint('Ой! Прорвались! +5 секунд дежурства.'); s.left = Math.min(t.dur, s.left + 5); resetIntruder(a, t); }
          if (flat(me, a.position) < 4) cur.target = a.position;
        });
        cur.count = near ? Math.ceil(s.left) + ' с' : 'вернись на пост';
        return s.left <= 0;
      }
      case 'lead': {
        var goal = loc(t.to), all = true;
        cur.target = goal;
        s.who.forEach(function (w, n) {
          if (!w.join) {
            all = false; cur.target = w.a.position;
            if (flat(me, w.a.position) < 1.4) { w.join = true; subtitle(CH[t.who[n]][0] + ' идёт за тобой.', 2); }
          } else if (flat(w.a.position, goal) > 1.6) {
            all = false;
            var dp = flat(w.a.position, me);
            if (dp > 8) { hint(CH[t.who[n]][0] + ' отстал(а)! Вернись.'); w.join = false; }
            else if (dp > 0.8 + n * 0.4) walk(w.a, me, 3.2, dt);
            if (flat(me, goal) < 1.5) walk(w.a, goal, 2.5, dt);
          }
        });
        if (updateWatch(s.watch, dt, t, s.fails)) {
          s.fails++; subtitle('Бабушка: Ага! А ну-ка стоять! (Начни от двери.)', 3);
          s.who.forEach(function (w, n) { place(t.who[n], t.from); w.join = false; });
        }
        return all;
      }
      case 'sneak': {
        var dest = loc(t.to); cur.target = dest; s.grace -= dt;
        var spotted = updateWatch(s.watch, dt, t, s.fails);
        if (t.polina) {
          s.polT -= dt;
          if (s.polT <= 0) { s.phase = 1 - s.phase; s.polT = s.phase ? 14 : 6; subtitle(s.phase ? '📱 Полина ушла лежать с телефоном в комнату Ирины. Пора!' : 'Полина вернулась в прихожую. Тося настороже!', 3); }
          walk(s.pol, loc(s.phase ? 'irinaRoom' : 'hall'), 2.4, dt);
          if (s.phase) { spotted = false; s.watch.forEach(function (w) { w.ring.visible = false; }); }
          cur.count = s.phase ? 'путь свободен ' + Math.ceil(s.polT) + ' с' : 'ждём ' + Math.ceil(s.polT) + ' с';
        }
        if (spotted && s.grace <= 0) {
          s.fails++; s.grace = 2.5;
          subtitle(t.polina ? 'Тося: ГАВ-ГАВ! (Кусь!) Назад!' : 'Тебя заметили! Отступаем.', 3);
          if (t.polina) setHP(getHP() - 5);
          teleport(s.origin);
          return false;
        }
        if (flat(me, dest) < 1.6) {
          if (!t.grab) return true;
          interactPrompt(t.grab); return pressed('KeyE');
        }
        return false;
      }
      case 'wait': {
        var spot = loc(t.at); cur.target = spot;
        if (t.leaving) t.leaving.forEach(function (id) { walk(actor(id, 'kitchen'), loc('boiler'), 0.9, dt); });
        if (flat(me, spot) < 2) {
          s.progress += dt;
          if (t.warm) S().warmth = Math.min(100, (S().warmth || 0) + dt * 100 / t.dur);
          cur.count = Math.min(100, Math.round(100 * s.progress / t.dur)) + '%';
        } else cur.count = 'подойди к метке';
        if (s.progress >= t.dur) { if (t.warm) { S().warmth = 100; setHP(100); } return true; }
        return false;
      }
      case 'meow': {
        var m0 = loc(t.at); cur.target = m0;
        if (flat(me, m0) < 3.5) {
          cur.prompt = '[M] Мяукнуть (' + s.progress + '/' + t.n + ')';
          s.cd = (s.cd || 0) - dt;
          if (pressed('KeyM') && s.cd <= 0) { s.progress++; s.cd = 0.35; subtitle(['Мяу!', 'МЯУ-У!', 'Мр-р-мяу!', 'МЯЯЯУ!!!'][s.progress % 4], 1); burst(me, 0x7dd3fc); }
        }
        return s.progress >= t.n;
      }
      case 'follow': {
        var end = s.route[0], dist2 = flat(me, s.a.position); cur.target = s.a.position;
        var arrived = flat(s.a.position, end) < 0.6;
        if (dist2 < 7 && !arrived) walk(s.a, end, 1.5, dt);
        else if (dist2 >= 7) hint('Не отставай: ' + CH[t.who][0] + ' уходит без тебя.');
        if (s.b) walk(s.b, s.a.position.clone().add(V(0.9, 0, -0.6)), 1.7, dt);
        if (dist2 < 0.6 && t.who === 'grandma') { s.near += dt; if (s.near > 1.5) { subtitle('Бабушка: Под ногами не путайся! (Отойди чуть назад.)', 2.5); teleport(me.clone().add(me.clone().sub(s.a.position).setY(0).normalize().multiplyScalar(2))); s.near = 0; } } else s.near = 0;
        cur.count = 'ещё ' + Math.ceil(flat(s.a.position, end)) + ' м';
        return arrived && flat(me, end) < 4;
      }
      case 'lure': {
        var lr3 = lureFor(s.a, CH[t.who][1] === 'human');
        cur.target = s.a.position;
        var dp3 = flat(me, s.a.position);
        if (lr3) { walk(s.a, lr3.obj.position, 1.6, dt); s.progress += dt; }
        else if (dp3 < 2.2) { s.progress += dt * (keys.KeyE ? 1 : 0); interactPrompt('Держи: отвлекать ' + CH[t.who][0] + ' (или Q / G / H)'); if (keys.KeyE) s.a.rotation.y += dt * 4; }
        cur.count = Math.min(100, Math.round(100 * s.progress / t.dur)) + '%';
        return s.progress >= t.dur;
      }
      case 'track': {
        var pr = s.prints[s.i];
        if (pr) {
          cur.target = pr.position;
          if (flat(me, pr.position) < 1.1) {
            pr.visible = false; s.i++;
            for (i = s.i; i < Math.min(s.i + 3, s.prints.length); i++) s.prints[i].visible = true;
          }
        } else {
          subtitle(CH[t.trails[s.n][2]][0] + ' нашёлся(-лась)! Мяу!', 2.5);
          if (s.n + 1 >= t.trails.length) return true;
          startTrail(R, s.n + 1);
        }
        cur.count = 'след ' + s.i + '/' + s.prints.length + ' · ' + Math.ceil(s.time) + ' с';
        return false;
      }
      case 'father': return stepFather(R);
    }
    return false;
  }

  function finishPart(t) {
    if (t.say) subtitle(t.say, 3.5);
    if (t.treat) { setHP(100); stat(['hunger', 'satiety'], 100); }
    if (t.cut) playCine(t.cut);
  }

  /* ===================== БОИ ===================== */
  function damageFoe(f, n) {
    f.hp -= n; f.flash = 0.25; burst(f.m.position, 0xff6b6b);
    var away = f.m.position.clone().sub(ppos()); away.y = 0; away.normalize(); f.m.position.addScaledVector(away, f.d.kind === 'king' ? 0.25 : 0.6);
    if (f.hp <= 0) { f.m.visible = false; burst(f.m.position, 0xffd23f); subtitle(f.d.name + ' повержен!', 1.6); }
  }
  function stepFight(R, dt) {
    var t = R.t, s = R.s, me = ppos(), alive = s.foes.filter(function (f) { return f.hp > 0; });
    var best = 1e9; cur.target = null;
    s.atk = (s.atk || 0) - dt;
    var swipe = pressed('KeyF') && s.atk <= 0;
    if (swipe) s.atk = 0.35;
    alive.forEach(function (f) {
      var d = flat(me, f.m.position), big = f.d.kind === 'king' ? 0.7 : 0;
      var lr = lureFor(f.m, false);
      f.flash -= dt; f.cd -= dt;
      f.m.scale.setScalar(f.size * (f.flash > 0 ? 1.2 : 1));
      if (lr) { walk(f.m, lr.obj.position, f.d.speed, dt); f.cd = Math.max(f.cd, 0.8); }
      else if (d > 0.7 + big && d < 9) walk(f.m, me, f.d.speed, dt);
      else if (d <= 1 + big && f.cd <= 0 && !air) { setHP(getHP() - f.d.dmg); f.cd = 1.5; hint(f.d.name + ' кусается! Бей лапой [F].'); burst(me, 0xff2222); }
      if (swipe && d < 1.7 + big) damageFoe(f, 1);
      if (landed && d < 1.3 + big) damageFoe(f, 2);
      if (d < best && f.hp > 0) { best = d; cur.target = f.m.position; }
    });
    var allies = t.allies || [];
    s.allyCd -= dt;
    allies.forEach(function (id, i) {
      var a = actor(id, t.at), foe = alive[i % Math.max(1, alive.length)];
      if (foe && foe.hp > 0 && !walk(a, foe.m.position.clone().add(V(0.6, 0, 0)), 2.2, dt) && flat(a.position, foe.m.position) < 1.2 && s.allyCd <= 0) { damageFoe(foe, 1); s.allyCd = 2.4; }
    });
    if (getHP() <= 0) {
      subtitle('Тёмка выбился из сил… Семья зализала раны. В бой!', 3);
      setHP(100); teleport(loc(t.at).add(V(0, 0, 3.5)));
      alive.forEach(function (f) { f.hp = Math.min(f.d.hp, f.hp + 1); f.cd = 2.5; });
    }
    var king = s.foes[0];
    cur.count = t.foes.length === 1 ? 'HP босса ' + Math.max(0, king.hp) + '/' + king.d.hp : (t.foes.length - alive.length) + '/' + t.foes.length;
    cur.prompt = best < 3 ? '[F] Удар лапой · прыжок сверху ×2' : cur.prompt;
    return s.foes.every(function (f) { return f.hp <= 0; });
  }
  function teleport(p) { var me = ppos(); me.x = p.x; me.z = p.z; if (G.player.velocity && G.player.velocity.set) G.player.velocity.set(0, 0, 0); last = me.clone(); }

  /* ===================== ОТЕЦ ===================== */
  var fatherObj = null;
  function spawnFather() {
    var res = null;
    if (typeof window.spawnSecretFather === 'function') { try { res = window.spawnSecretFather(); } catch (e) { console.warn('spawnSecretFather:', e); } }
    fatherObj = res && (res.isObject3D ? res : res.mesh || res.group) || realNpc('father') || place('father', 'veranda');
    if (fatherObj === actors.father) { var p = loc('veranda'); fatherObj.position.set(p.x, fatherObj.position.y, p.z + 2.5); fatherObj.rotation.y = Math.PI; }
  }
  var FATHER = {
    a: { text: 'Отец: …Вырос. Шрам у глаза помнишь? Нет. Ты был меньше мандарина, когда я ушёл.', choices: [['Кто ты такой?', 'who'], ['Я знаю этот запах… Папа?', 'dad'], ['*Выгнуть спину* Это наш двор!', 'angry']] },
    who: { text: 'Отец: Меня зовут по-разному. На районе — Чёрный. Мне три года и четыре месяца, и половину из них я держу все помойки от рынка до леса.', choices: [['И зачем пришёл к нам?', 'why'], ['Ты… мой отец?', 'dad']] },
    dad: { text: 'Отец: Да. Твой и этого обжоры Бармалея. Ириска знает, почему я ушёл: за мной шла война. Лучше отец далеко, чем беда у порога.', choices: [['Мы мёрзли и голодали без тебя.', 'hurt'], ['Расскажи про войну.', 'why']] },
    angry: { text: 'Отец: (усмехается) Хорошая стойка. Моя. Расслабь хвост, сын, я не драться пришёл.', choices: [['Сын?!', 'dad'], ['Тогда говори, зачем пришёл.', 'why']] },
    hurt: { text: 'Отец: …Знаю. Кто, по-твоему, отвадил от забора чужих псов в ноябре? Но это не оправдание. Я должен вам много карасей.', choices: [['Останься на праздник.', 'stay'], ['Что тебе нужно от меня?', 'why']] },
    stay: { text: 'Отец: (долго смотрит на тёплое окно) Не сегодня. Если я войду в этот дом, следом придут те, кому я должен когтями.', choices: [['Кто придёт?', 'why']] },
    why: { text: 'Отец: Кланы делят город. Рыночные, вокзальные, лесные. Шрам — мелочь, разведчик. Мне нужен кот с головой. Мне нужен ты.', choices: [['Я пойду, но семья — прежде всего.', 'yes'], ['Моё место здесь.', 'no'], ['Дай мне подумать.', 'think']] },
    yes: { text: 'Отец: Семья прежде всего. Ответ настоящего босса. За забором большой мир, Тёмка. Я буду ждать у Берёзы.', end: 'yes' },
    no: { text: 'Отец: Упрямый. Хорошо. Но война не спрашивает, где твоё место. Когда она постучит в забор — позови. Большой мир ждёт.', end: 'no' },
    think: { text: 'Отец: Думай. Умный кот не прыгает в сугроб, не проверив дна. Но до весны реши: двор или большой мир.', end: 'think' }
  };
  function stepFather(R) {
    var s = R.s; cur.target = fatherObj.position;
    if (s.end) return true;
    if (flat(ppos(), fatherObj.position) < 2.5) {
      interactPrompt('Поговорить с чёрным котом');
      if (pressed('KeyE')) {
        var show = function (id) {
          var n = FATHER[id];
          openDialog([{ text: n.text, choices: n.choices && n.choices.map(function (c) { return { label: 'Тёмка: ' + c[0], go: function () { show(c[1]); } }; }) }], function () {
            if (n.end) { s.end = n.end; M.fatherChoice = n.end; }
          });
        };
        show('a');
      }
    }
    return false;
  }

  /* ===================== ДИАЛОГИ ===================== */
  function openDialog(lines, done) {
    closeDialog();
    var el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);width:min(560px,92vw);background:rgba(15,23,42,.94);color:#f1f5f9;border:1px solid #fb923c;border-radius:14px;padding:14px;font:14px/1.45 system-ui,sans-serif;z-index:80';
    document.body.appendChild(el);
    dialog = { el: el, lines: lines, i: 0, done: done };
    drawDialog();
  }
  function drawDialog() {
    var l = dialog.lines[dialog.i], el = dialog.el;
    el.innerHTML = '<div style="margin-bottom:10px">' + esc(l.text) + '</div>';
    var list = l.choices || [{ label: 'Дальше [E]', go: null }];
    list.forEach(function (c, n) {
      var b = document.createElement('button');
      b.textContent = l.choices ? (n + 1) + '. ' + c.label : c.label;
      b.style.cssText = 'display:block;width:100%;text-align:left;margin-top:6px;padding:7px 10px;border-radius:8px;border:0;background:#334155;color:#fff;cursor:pointer;font:13px system-ui';
      b.onclick = function () { chooseDialog(n); };
      el.appendChild(b);
    });
  }
  function chooseDialog(n) {
    if (!dialog) return;
    var l = dialog.lines[dialog.i];
    if (l.choices) { var c = l.choices[n]; if (!c) return; closeDialog(); c.go(); return; }
    dialog.i++;
    if (dialog.i < dialog.lines.length) drawDialog();
    else { var d = dialog.done; closeDialog(); if (d) d(); }
  }
  function closeDialog() { if (dialog) { dialog.el.remove(); dialog = null; } }

  /* ===================== КАТ-СЦЕНЫ ===================== */
  // cast: [id, точка, dx, dz] · shot: [точка, угол0, угол1, радиус0, радиус1, высота, сек, текст]
  var CINE = {
    praise: { cast: [['grandma', 'kitchen', 0, -0.8], ['barmaley', 'kitchen', 0.8, 0.3], ['iriska', 'kitchen', -0.8, 0.3]], shots: [['kitchen', 0.3, 1.1, 3.5, 2.6, 2, 3.5, 'Бабушка: Это что же… караси вернулись?!'], ['kitchen', -0.6, -0.1, 2.4, 2, 1.4, 4, 'Бабушка: Ай да Тёмка! Ай да молодец! Открывается Зимний Магазин Приколюх!']] },
    boss: { cast: [], fx: 'quake', shots: [['cellarDeep', 0, 1.6, 4.5, 2.5, 1.6, 3.5, 'Крысиный Король: КТО ПОСМЕЛ ТРЕВОЖИТЬ МОЙ КАРТОФЕЛЬНЫЙ ТРОН?!']] },
    bossDown: { cast: [['barmaley', 'cellarDeep', 1, 0]], fx: 'quake', shots: [['cellarDeep', 2, 3.4, 3, 4, 2, 4, 'Крысиный Король: Я отступаю… но помните мою корону! Бармалей: Уже забыл!']] },
    arrival: { cast: [['denis', 'gate', -2, 0], ['alina', 'gate', -1, 0.3], ['polina', 'gate', 0, 0], ['tosya', 'gate', 0.5, -0.7], ['valera', 'gate', 1.2, 0], ['veronika', 'gate', 2, 0.3], ['ira', 'gate', 2.8, 0]], move: 'hall', shots: [['gate', -0.4, 0.4, 7, 5, 2.8, 4, 'Приехали! Денис, Алина, Полина с таксой Тосей из Минска, Валера, Вероника и Ира!'], ['living', 0, 1.8, 4.5, 3.5, 2.4, 4, 'Валера: Заноси! Ёлка в гостиной — пошире дверь!'], ['radiator', -0.6, 0.2, 2.6, 2, 1.3, 4, 'Полина: Тося, сиди тут. (Оранжевый проводок привязан к белой батарее.)']], scene: 'tree' },
    standoff: { cast: [['shram', 'pool', 0, 1.8], ['klyk', 'pool', 1.3, 2], ['bochka', 'pool', -1.3, 2], ['barmaley', 'pool', 0.9, -1.6], ['iriska', 'pool', -0.9, -1.6]], shots: [['pool', 1.57, 1.9, 5, 4, 1.2, 3.5, 'Шрам: Этот лёд теперь наш. И курятник тоже.'], ['pool', -1.57, -1.2, 4, 3, 1, 3, 'Бармалей: Скажи это моим когтям!'], ['pool', 0, 2.5, 6, 6, 3.5, 3, 'Ириска: За семью. Вперёд!']] },
    guests: { cast: [['violetta', 'gate', 0, 0], ['sasha', 'gate', 0.9, 0], ['grandma', 'gate', -1.4, -1], ['valera', 'gate', -2, -0.4], ['denis', 'gate', 1.9, -0.8], ['alina', 'gate', 2.5, -0.2]], shots: [['gate', -0.5, 0.3, 6, 4, 2.4, 4, '20:00. У белого гаража тормозит машина: Виолетта и Саша!'], ['gate', 0.6, 1, 3.5, 3, 1.8, 3.5, 'Бабушка: Наконец-то! Вся семья в сборе.']] },
    fireworks: { cast: [['sasha', 'yard', -1.5, 1], ['valera', 'yard', 1.5, 1]], fx: 'fireworks', shots: [['yard', 3.14, 3.5, 6, 7, 1.2, 4, 'Саша: Поджигаю! Отойти на пять шагов!'], ['yard', 0, 1.2, 9, 11, 2, 5, 'БАХ! Небо над двором расцветает огнями!']] },
    toast: { cast: [['denis', 'hall2', -1.8, -1], ['alina', 'hall2', -0.6, -1], ['polina', 'hall2', 0.6, -1], ['veronika', 'hall2', -1.6, 1.2], ['violetta', 'hall2', -0.4, 1.2], ['sasha', 'hall2', 0.8, 1.2], ['ira', 'hall2', 2, 1.2], ['grandma', 'hall2', -2.8, 0.1], ['valera', 'hall2', 2.8, 0.1]], scene: 'table', fx: 'confetti', shots: [['hall2', -0.5, 0.5, 6, 5, 3, 4, 'Куранты: БОМ… БОМ… БОМ!'], ['hall2', 1, 2.2, 5, 4.5, 2.4, 4.5, 'Все: С НОВЫМ ГОДОМ! *дзынь*'], ['hall2', -1.57, -1.1, 4.5, 3.5, 1.8, 3.5, 'Бабушка: Ну уж ладно… Сегодня котам в зал МОЖНО!']] },
    finale: { cast: [['father', 'fence', 0, 0], ['iriska', 'yard', -1.2, -1], ['barmaley', 'yard', 1.2, -1], ['mishka', 'yard', -0.5, -1.4], ['bantik', 'yard', 0.5, -1.4]], fx: 'fireworks', shots: [['fence', 2.6, 3.6, 3, 2.2, 1, 4.5, 'Отец: Большой мир начинается за этим забором, Тёмка.'], ['yard', 3.14, 4, 4, 5, 1.6, 4.5, 'Ириска: Куда бы ты ни пошёл — возвращайся домой.'], ['birch', 0, 1.5, 7, 11, 5, 5, 'Под залпами салюта чёрный силуэт растворяется в ночи…']], title: true }
  };

  function playCine(id, custom) {
    var c = custom || CINE[id]; if (!c) return;
    if (cine) { cine.queue.push([id, custom]); return; }
    var objs = [], hidden = [], cast = [];
    (c.cast || []).forEach(function (e) {
      var real = realNpc(e[0]); if (real && real.visible) { real.visible = false; hidden.push(real); }
      if (actors[e[0]] && actors[e[0]].visible) { actors[e[0]].visible = false; hidden.push(actors[e[0]]); }
      if (e[0] === 'father' && fatherObj && fatherObj.visible) { fatherObj.visible = false; hidden.push(fatherObj); }
      var a = makeChar(e[0]), p = loc(e[1]).add(V(e[2], 0, e[3])); a.position.copy(p);
      var f = loc(e[1]); a.rotation.y = Math.atan2(f.x - p.x, f.z - p.z);
      root.add(a); objs.push(a); cast.push(a);
    });
    if (c.scene === 'tree') {
      var tr = new T.Group(); cone(0.9, 1.2, 0x14663a, 0, 0.8, 0, tr); cone(0.6, 1, 0x1d8049, 0, 1.6, 0, tr); tr.position.copy(loc('gate')).add(V(-3.5, 0, 0)); root.add(tr); objs.push(tr); c._tree = tr;
      var rad = new T.Group(); box(0.9, 0.5, 0.14, 0xffffff, 0, 0.45, 0, rad); box(0.04, 0.04, 1, 0xff7a00, 0, 0.25, -0.55, rad, true); rad.position.copy(loc('radiator')).add(V(0, 0, 0.6)); root.add(rad); objs.push(rad);
    }
    if (c.scene === 'table') {
      var tb = new T.Group(); box(4.8, 0.1, 1.3, 0x7c2d12, 0, 0.75, 0, tb); box(4.6, 0.02, 0.5, 0xffffff, 0, 0.82, 0, tb);
      for (var i = 0; i < 9; i++) { cone(0.06, 0.16, 0xffe28a, -2 + i * 0.5, 0.92, i % 2 ? 0.35 : -0.35, tb, true); ball(0.11, i % 3 ? 0xff8a00 : 0xc9772e, -1.9 + i * 0.47, 0.9, 0, tb); }
      tb.position.copy(loc('hall2')); root.add(tb); objs.push(tb);
    }
    cine = { c: c, i: 0, t: 0, objs: objs, hidden: hidden, cast: cast, queue: [], clock: 0, fxT: 0 };
    var bars = document.createElement('div');
    bars.style.cssText = 'position:fixed;inset:0;z-index:70;pointer-events:none';
    bars.innerHTML = '<div style="position:absolute;top:0;left:0;right:0;height:9vh;background:#000"></div><div style="position:absolute;bottom:0;left:0;right:0;min-height:14vh;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:8px 18px;font:16px system-ui,sans-serif"></div>';
    var skip = document.createElement('button');
    skip.textContent = 'Пропустить [X]';
    skip.style.cssText = 'position:absolute;top:2vh;right:12px;pointer-events:auto;background:#334155;color:#fff;border:0;border-radius:6px;padding:4px 10px;font:12px system-ui;cursor:pointer';
    skip.onclick = endCine; bars.appendChild(skip);
    document.body.appendChild(bars);
    cine.el = bars; cine.text = bars.children[1];
    cine.text.textContent = c.shots[0][7];
  }
  function updateCine(dt) {
    var c = cine.c, sh = c.shots[cine.i];
    cine.t += dt; cine.clock += dt; cine.fxT -= dt;
    cine.cast.forEach(function (a, n) {
      var b = a.userData.kfBody; b.position.y = Math.abs(Math.sin(cine.clock * 3 + n)) * 0.05;
      if (c.move && cine.i === 0) a.position.z -= dt * 0.35;
      if (c.move && cine.i === 1 && !a.userData.moved) { a.userData.moved = true; var p = loc(n === 3 ? 'radiator' : 'living'); a.position.set(p.x + (n - 3) * (n === 3 ? 0 : 0.6), a.position.y, p.z + 1); }
      if (c.move && cine.i === 2 && n === 3) a.position.copy(loc('radiator'));
    });
    if (c._tree && cine.i === 1) c._tree.position.lerp(loc('living'), Math.min(1, dt * 1.5));
    if (c.fx === 'fireworks' && cine.fxT <= 0) { cine.fxT = 0.45; var y = loc('yard'); burst(y.add(V(rnd(-6, 6), rnd(3.5, 6.5), rnd(-3, 6))), [0xff3b6b, 0x35c6ff, 0x8cff5a, 0xffd23f, 0xd56bff][Math.random() * 5 | 0], 60, 3.5); }
    if (c.fx === 'confetti' && cine.fxT <= 0) { cine.fxT = 0.5; burst(loc('hall2').add(V(rnd(-2, 2), 2.5, rnd(-1, 1))), Math.random() < 0.5 ? 0xffd23f : 0xff5d8f, 30, 1.5); }
    if (c.fx === 'quake' && cine.fxT <= 0) { cine.fxT = 0.3; burst(loc('cellarDeep').add(V(rnd(-2, 2), 0.2, rnd(-2, 2))), 0x8b7355, 12, 1); }
    if (cine.t >= sh[6]) {
      cine.i++; cine.t = 0;
      if (cine.i >= c.shots.length) endCine();
      else cine.text.textContent = c.shots[cine.i][7];
    }
  }
  function endCine() {
    if (!cine) return;
    var c = cine.c, q = cine.queue;
    cine.objs.forEach(remove); cine.hidden.forEach(function (o) { o.visible = true; }); cine.el.remove();
    cine = null; last = null;
    if (c.title) showFinal();
    if (q.length) { var n = q.shift(); playCine(n[0], n[1]); if (cine) cine.queue = q; }
  }
  // Подмена камеры только на время отрисовки — не ломает камеру основной игры
  var camBackup = null;
  function hookCamera() {
    var sc = G.scene, before = sc.onBeforeRender, after = sc.onAfterRender;
    sc.onBeforeRender = function (renderer, scene, camera) {
      if (before) before.apply(this, arguments);
      if (!cine || !camera || (G.camera && camera !== G.camera)) return;
      var sh = cine.c.shots[cine.i], k = Math.min(1, cine.t / sh[6]); k = k * k * (3 - 2 * k);
      var f = loc(sh[0]), a = sh[1] + (sh[2] - sh[1]) * k, r = sh[3] + (sh[4] - sh[3]) * k;
      camBackup = { p: camera.position.clone(), q: camera.quaternion.clone(), c: camera };
      var pos = V(f.x + Math.sin(a) * r, f.y + sh[5], f.z + Math.cos(a) * r);
      var lookY = f.y + (cine.c.fx === 'fireworks' && cine.i === 1 ? 4 : 0.6);
      if (camera.parent && camera.parent !== scene) { camera.parent.updateMatrixWorld(); camera.parent.worldToLocal(pos); }
      camera.position.copy(pos); camera.lookAt(f.x, lookY, f.z); camera.updateMatrixWorld(true);
    };
    sc.onAfterRender = function () {
      if (after) after.apply(this, arguments);
      if (camBackup) { camBackup.c.position.copy(camBackup.p); camBackup.c.quaternion.copy(camBackup.q); camBackup.c.updateMatrixWorld(true); camBackup = null; }
    };
  }
  function showFinal() {
    finalEl = document.createElement('div');
    finalEl.style.cssText = 'position:fixed;inset:0;z-index:100;background:radial-gradient(circle,#1e1b4b,#000);color:#fde68a;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font:700 clamp(20px,4vw,38px) Georgia,serif';
    finalEl.innerHTML = '<div>Продолжение следует в<br>Кошачья Семейка 3: Тень Босса (Война Кланов)...</div><button style="margin-top:28px;padding:10px 22px;border:0;border-radius:10px;background:#f97316;color:#fff;font:600 14px system-ui;cursor:pointer">Остаться во дворе</button>';
    finalEl.querySelector('button').onclick = function () { finalEl.remove(); finalEl = null; };
    document.body.appendChild(finalEl);
  }

  /* ===================== ЧАСТИЦЫ ===================== */
  function burst(pos, color, n, speed) {
    n = n || 14; speed = speed || 1.6;
    var arr = new Float32Array(n * 3), vel = [];
    for (var i = 0; i < n; i++) {
      arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y + 0.3; arr[i * 3 + 2] = pos.z;
      vel.push(V(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.5, 1)));
    }
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(arr, 3));
    var pts = new T.Points(geo, new T.PointsMaterial({ color: color, size: n > 30 ? 0.18 : 0.09, transparent: true, depthWrite: false }));
    pts.frustumCulled = false; root.add(pts); fx.push({ p: pts, v: vel, life: n > 30 ? 1.8 : 0.7, max: n > 30 ? 1.8 : 0.7 });
  }
  function updateFx(dt) {
    for (var i = fx.length - 1; i >= 0; i--) {
      var f = fx[i], a = f.p.geometry.attributes.position;
      f.life -= dt;
      for (var j = 0; j < f.v.length; j++) { var v = f.v[j]; v.y -= dt * 1.2; a.setXYZ(j, a.getX(j) + v.x * dt, a.getY(j) + v.y * dt, a.getZ(j) + v.z * dt); }
      a.needsUpdate = true; f.p.material.opacity = Math.max(0, f.life / f.max);
      if (f.life <= 0) { remove(f.p); fx.splice(i, 1); }
    }
  }

  /* ===================== МАРКЕР ===================== */
  function buildMarker() {
    var g = new T.Group();
    function m(geo, op) { var x = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: op, depthTest: false, depthWrite: false, side: T.DoubleSide })); x.renderOrder = 999; g.add(x); return x; }
    var ring = m(new T.TorusGeometry(0.55, 0.045, 8, 36), 0.9); ring.rotation.x = Math.PI / 2; ring.position.y = 0.08;
    var arrow = m(new T.ConeGeometry(0.17, 0.36, 4), 0.95); arrow.rotation.x = Math.PI;
    var beam = m(new T.CylinderGeometry(0.06, 0.3, 2.2, 12, 1, true), 0.18); beam.position.y = 1.1;
    g.userData = { ring: ring, arrow: arrow, t: 0 };
    root.add(g); return g;
  }
  function updateMarker(dt) {
    var u = marker.userData; u.t += dt;
    marker.visible = !!(cur && cur.target) && !cine;
    if (!marker.visible) return;
    marker.position.set(cur.target.x, groundY || 0, cur.target.z);
    u.ring.scale.setScalar(1 + Math.sin(u.t * 4) * 0.15);
    u.arrow.position.y = 1.7 + Math.sin(u.t * 3) * 0.15; u.arrow.rotation.y += dt * 2;
  }

  /* ===================== HUD ===================== */
  function buildHud() {
    hud = document.createElement('div');
    hud.id = 'kf-missions';
    hud.style.cssText = 'position:fixed;top:8px;left:8px;width:max-content;min-width:170px;max-width:260px;box-sizing:border-box;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.7);color:#f1f5f9;font:12px/1.35 system-ui,sans-serif;z-index:50;user-select:none';
    hud.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b data-k="fish" style="color:#fbbf24"></b><button data-k="min" style="background:none;border:1px solid #64748b;color:#fff;border-radius:5px;cursor:pointer;font:12px monospace;padding:0 4px">[ - ]</button></div><div data-k="body"><div data-k="title" style="font-weight:700;margin-top:4px;color:#fdba74"></div><div data-k="task" style="margin-top:2px"></div><div data-k="sub" style="color:#93c5fd"></div><div data-k="info" style="color:#a7f3d0"></div><div data-k="prompt" style="color:#fde047;font-weight:700"></div><div data-k="btns" style="display:flex;flex-wrap:wrap;gap:3px;margin-top:5px"></div></div>';
    document.body.appendChild(hud);
    var el = function (k) { return hud.querySelector('[data-k="' + k + '"]'); };
    hud.els = {}; ['fish', 'min', 'body', 'title', 'task', 'sub', 'info', 'prompt', 'btns'].forEach(function (k) { hud.els[k] = el(k); });
    hud.els.min.onclick = function () { M.min = !M.min; renderHud(); this.blur(); };
    [['E', 'KeyE'], ['🐾F', 'KeyF'], ['Мяу', 'KeyM'], ['🛒', 'KeyB']].forEach(function (b) {
      var x = document.createElement('button'); x.textContent = b[0];
      x.style.cssText = 'background:#334155;border:0;color:#fff;border-radius:5px;padding:2px 8px;font:11px system-ui;cursor:pointer;touch-action:none';
      x.onpointerdown = function (e) { e.preventDefault(); press(b[1]); };
      x.onpointerup = x.onpointerleave = function () { keys[b[1]] = false; };
      hud.els.btns.appendChild(x);
    });
  }
  function renderHud() {
    if (!hud) return;
    var e = hud.els, gadgets = [];
    e.fish.textContent = '🐟 Золотые рыбки: ' + M.fish;
    e.min.textContent = M.min ? '[ + ]' : '[ - ]';
    e.body.style.display = M.min ? 'none' : 'block';
    if (M.min) return;
    if (M.idx >= MISSIONS.length) {
      e.title.textContent = '🎆 Все 30 миссий пройдены!'; e.task.textContent = 'Гуляй по двору. С Новым годом!'; e.sub.textContent = e.info.textContent = e.prompt.textContent = ''; return;
    }
    var m = MISSIONS[M.idx], R = cur && cur.run;
    e.title.textContent = (M.idx + 1) + '/30 · ' + m[0];
    e.task.textContent = 'Задача ' + (M.task + 1) + ' из 4: ' + m[1][M.task].text;
    e.sub.textContent = R && R.t.k === 'multi' && R.sub ? '▸ ' + R.sub.t.text + ' (' + (R.s.i + 1) + '/' + R.t.parts.length + ')' : '';
    if (has('laser')) gadgets.push('Q🔴'); if (has('squeaker')) gadgets.push('G🐭'); if (has('windmouse')) gadgets.push('H🛞');
    if (M.inv.mint > 0) gadgets.push('V🌿' + M.inv.mint); if (M.inv.cream > 0) gadgets.push('N🥛' + M.inv.cream);
    var info = [];
    if (cur && cur.count) info.push(cur.count);
    if (cur && cur.target) info.push('📍' + Math.round(flat(ppos(), cur.target)) + ' м');
    var hp = Math.round(getHP()), w = S().warmth;
    info.push('❤' + hp + (typeof w === 'number' ? ' 🔥' + Math.round(w) : ''));
    if (gadgets.length) info.push(gadgets.join(' '));
    e.info.textContent = info.join(' · ');
    e.prompt.textContent = (cur && cur.prompt) || '';
  }

  /* ===================== МАГАЗИН ===================== */
  function openShop() {
    if (!ready) return;
    if (M.done < 5) { subtitle('🔒 Зимний Магазин откроется после 5-й миссии (пройдено ' + M.done + '/5).', 3); return; }
    if (shopEl) { closeShop(); return; }
    shopEl = document.createElement('div');
    shopEl.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,.7);z-index:90;display:flex;align-items:center;justify-content:center;padding:12px;font:13px system-ui,sans-serif';
    document.body.appendChild(shopEl);
    if (document.exitPointerLock) document.exitPointerLock();
    drawShop();
  }
  function drawShop() {
    var scroll = shopEl.firstChild ? shopEl.firstChild.scrollTop : 0;
    shopEl.innerHTML = '';
    var p = document.createElement('div');
    p.style.cssText = 'width:min(720px,100%);max-height:88vh;overflow:auto;background:#0f172a;color:#f1f5f9;border:2px solid #38bdf8;border-radius:16px;padding:16px';
    p.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:17px">❄️ Зимний Магазин Приколюх · 🐟 ' + M.fish + '</b></div>';
    var close = document.createElement('button'); close.textContent = '✕ Закрыть'; close.onclick = closeShop;
    close.style.cssText = 'background:#475569;color:#fff;border:0;border-radius:8px;padding:5px 12px;cursor:pointer';
    p.firstChild.appendChild(close);
    var grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px';
    SHOP.forEach(function (it) {
      var owned = !it[5] && M.inv[it[0]], card = document.createElement('div');
      card.style.cssText = 'background:#1e293b;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:5px';
      card.innerHTML = '<div><span style="font-size:22px">' + it[1] + '</span> <b>' + it[2] + '</b></div><div style="color:#94a3b8;flex:1">' + it[3] + '</div>';
      var b = document.createElement('button');
      b.textContent = owned ? '✔ Куплено' : 'Купить за ' + it[4] + ' 🐟' + (it[5] && M.inv[it[0]] ? ' (есть ' + M.inv[it[0]] + ')' : '');
      b.disabled = owned || M.fish < it[4];
      b.style.cssText = 'border:0;border-radius:8px;padding:6px;color:#fff;cursor:' + (b.disabled ? 'default' : 'pointer') + ';background:' + (owned ? '#15803d' : b.disabled ? '#475569' : '#ea580c');
      b.onclick = function () { buy(it); };
      card.appendChild(b); grid.appendChild(card);
    });
    p.appendChild(grid); shopEl.appendChild(p); p.scrollTop = scroll;
  }
  function buy(it) {
    if (M.fish < it[4] || (!it[5] && M.inv[it[0]])) return;
    addFish(-it[4]); M.inv[it[0]] = (M.inv[it[0]] || 0) + 1;
    subtitle('Куплено: ' + it[2], 2.5);
    applyGear(); save(); drawShop(); renderHud();
  }
  function closeShop() { if (shopEl) { shopEl.remove(); shopEl = null; last = null; } }

  // Видимые аксессуары
  function dress(id, key, build) {
    var real = realNpc(id), list = [real, actors[id]];
    temps.forEach(function (o) { if (o.userData.kfId === id) list.push(o); });
    list.forEach(function (o) { if (o && !o.userData['kf_' + key]) { var g = new T.Group(); build(g); o.add(g); o.userData['kf_' + key] = true; } });
  }
  function applyGear() {
    S().inventory = S().inventory || {};
    if (!Array.isArray(S().inventory)) for (var k in M.inv) S().inventory[k] = M.inv[k];
    S().mods = { coldRate: has('scarf') ? 0.5 : 1, snowImmune: has('booties'), snowSpeed: has('booties') ? 1.3 : 1, noise: has('slippers') ? 0.35 : 1, jump: M.mintT > 0 ? 1.35 : 1 };
    if (has('collar') && !collar) {
      collar = new T.Group();
      var ring = mesh(new T.TorusGeometry(0.16, 0.03, 8, 24), 0x22ffee, 0, 0, 0, collar, true); ring.rotation.x = Math.PI / 2;
      var l = new T.PointLight(0x55ffee, 6, 9, 1.4); l.position.y = 0.5; collar.add(l); root.add(collar);
    }
    if (M.inv.santa) dress('barmaley', 'santa', function (g) { cone(0.14, 0.26, 0xd62828, 0, 0.84, 0.34, g); ball(0.05, 0xffffff, 0, 0.99, 0.34, g); box(0.34, 0.2, 0.3, 0xd62828, 0, 0.36, 0.06, g); box(0.35, 0.04, 0.31, 0xffffff, 0, 0.26, 0.06, g); });
    if (M.inv.bows) [['bantik', 0xe11d48], ['mishka', 0x2563eb]].forEach(function (b) { dress(b[0], 'bow', function (g) { ball(0.07, b[1], -0.08, 0.38, 0.5, g); ball(0.07, b[1], 0.08, 0.38, 0.5, g); ball(0.035, b[1], 0, 0.38, 0.53, g); }); });
    if (M.inv.brooch) dress('iriska', 'brooch', function (g) { for (var i = 0; i < 3; i++) box(0.14, 0.02, 0.02, 0xe2e8f0, 0, 0.36, 0.5, g, true).rotation.z = i * Math.PI / 3; });
    if (M.inv.bone) dress('baikal', 'blanket', function (g) { box(0.36, 0.08, 0.4, 0x9a3412, 0, 0.5, -0.02, g); box(0.3, 0.05, 0.07, 0xfff7ed, 0, 0.3, 0.6, g); });
  }
  function updateGear(dt) {
    var me = ppos(), s = S();
    if (collar) collar.position.set(me.x, me.y + 0.35, me.z);
    var outdoor = typeof s.outdoors === 'boolean' ? s.outdoors : OUTDOOR.some(function (k) { return flat(me, loc(k)) < 4.5; });
    var snow = typeof s.inSnow === 'boolean' ? s.inSnow : outdoor;
    // Тепло: если основная игра ведёт s.warmth — корректируем её расход, иначе считаем сами
    if (M.ownCold) {
      var w = typeof s.warmth === 'number' ? s.warmth : 100;
      w += outdoor ? -dt * 0.7 * (has('scarf') ? 0.5 : 1) * (has('booties') ? 0.8 : 1) : dt * 4;
      s.warmth = Math.max(0, Math.min(100, w));
      if (s.warmth <= 0) { setHP(Math.max(5, getHP() - dt * 2)); hint('Тёмка замерзает! Беги в дом, к котлу!'); }
    } else if (typeof s.warmth === 'number' && M.prevWarm !== undefined && s.warmth < M.prevWarm && has('scarf')) s.warmth += (M.prevWarm - s.warmth) * 0.5;
    M.prevWarm = s.warmth;
    if (has('booties')) {
      if (snow && last) { var dx = me.x - last.x, dz = me.z - last.z; if (dx * dx + dz * dz < 0.36) { me.x += dx * 0.3; me.z += dz * 0.3; } }
      if (snow && typeof s.snowDamage === 'number') s.snowDamage = 0;
    }
    if (M.mintT > 0) {
      M.mintT -= dt; stat(['stamina'], 100);
      if (!s.nativeJump && last && me.y > last.y && me.y - last.y < 0.4) me.y += (me.y - last.y) * 0.3;
      if (M.mintT <= 0) { setJump(1); applyGear(); subtitle('Мята выветрилась.', 2); }
    }
    radar();
  }
  function radar() {
    var targets = [];
    if (has('radar')) {
      if (bonusFish && bonusFish.visible) targets.push([bonusFish.position, 0xffd23f]);
      var R = cur && cur.run; if (R && R.sub) R = R.sub;
      if (R) {
        (R.s.items || []).forEach(function (i) { var o = i.m || i; if (o.visible && !i.done) targets.push([o.position, R.t.item === 'fish' ? 0xffd23f : 0xff5555]); });
        (R.s.foes || []).forEach(function (f) { if (f.hp > 0) targets.push([f.m.position, 0xff5555]); });
      }
      Object.keys(CH).forEach(function (id) { var o = actors[id] || realNpc(id); if (o && o.visible) targets.push([o.position, 0x4ade80]); });
    }
    while (radarMarks.length < targets.length) {
      var s = new T.Mesh(new T.OctahedronGeometry(0.11), new T.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.85 }));
      s.renderOrder = 998; root.add(s); radarMarks.push(s);
    }
    radarMarks.forEach(function (m, i) {
      m.visible = i < targets.length;
      if (m.visible) { m.position.copy(targets[i][0]); m.position.y += 1.2; m.material.color.setHex(targets[i][1]); }
    });
  }

  /* ===================== ХОД МИССИЙ ===================== */
  function clearMissionWorld() {
    if (cur) cleanup(cur.run);
    temps.slice().forEach(remove);
    for (var k in actors) remove(actors[k]);
    actors = {}; bonusFish = null;
  }
  function beginTask() {
    if (cur) cleanup(cur.run);
    if (M.idx >= MISSIONS.length) { cur = null; renderHud(); return; }
    cur = { run: newRun(MISSIONS[M.idx][1][M.task]), target: null, prompt: '', count: '' };
    start(cur.run);
    applyGear(); renderHud();
  }
  function beginMission() {
    clearMissionWorld(); cur = null;
    if (M.idx >= MISSIONS.length) { renderHud(); return; }
    var m = MISSIONS[M.idx], first = m[1][0], at = first.at || first.from || (first.parts && first.parts[0].at) || 'kitchen';
    beginTask();
    // бонусная золотая рыбка миссии
    bonusFish = temp(makeItem('fish')); bonusFish.position.copy(loc(['gazebo', 'kobur', 'universal', 'woodpile', 'pool', 'living'][M.idx % 6])).add(V(1, 0, 1));
    var focus = at;
    playCine(null, { cast: [], shots: [[focus, M.idx * 0.7, M.idx * 0.7 + 0.9, 4.5, 3, 2.3, 3, 'Миссия ' + (M.idx + 1) + ' из 30: «' + m[0] + '»']] });
  }
  function completeTask() {
    var t = cur.run.t;
    finishPart(t);
    burst(ppos(), 0x4ade80, 24);
    M.task++;
    if (M.task < 4) { save(); beginTask(); return; }
    var reward = 12 + Math.floor(M.idx / 4), name = MISSIONS[M.idx][0];
    addFish(reward); M.done = Math.max(M.done, M.idx + 1); M.idx++; M.task = 0;
    stat(['hunger', 'satiety'], 100);
    save();
    subtitle('✅ Миссия «' + name + '» выполнена! +' + reward + ' 🐟' + (M.done === 5 ? ' Открыт магазин [B]!' : ''), 4);
    cleanup(cur.run); cur.target = null;
    var p = V().copy(ppos());
    if (M.idx < MISSIONS.length) playCine(null, { cast: [], fx: 'confetti', shots: [[p, 0, 1.6, 3.2, 2.4, 1.8, 2.5, '✅ «' + name + '» — выполнено!']] });
    M.pending = true;
    cur = null; renderHud();
  }

  /* ===================== ВВОД ===================== */
  function press(code) {
    keys[code] = true;
    if (!ready || G.state.paused) return;
    if (cine) { if (code === 'KeyX' || code === 'Escape') endCine(); return; }
    if (shopEl) { if (code === 'KeyB' || code === 'Escape') closeShop(); return; }
    if (dialog) {
      if (code === 'KeyE' || code === 'Enter') { if (!dialog.lines[dialog.i].choices) chooseDialog(0); }
      else if (/^Digit[1-3]$/.test(code)) chooseDialog(+code.slice(5) - 1);
      return;
    }
    queue[code] = true;
    if (code === 'KeyB') openShop();
    else if (code === 'KeyQ') useGadget('laser');
    else if (code === 'KeyG') useGadget('squeaker');
    else if (code === 'KeyH') useGadget('windmouse');
    else if (code === 'KeyV') consume('mint');
    else if (code === 'KeyN') consume('cream');
  }
  function onKeyDown(e) { if (e.repeat) return; if (/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return; press(e.code); }
  function onKeyUp(e) { keys[e.code] = false; }
  function onBlur() { keys = {}; }

  /* ===================== ПУБЛИЧНЫЕ ФУНКЦИИ ===================== */
  function loadData() {
    var d = G.state.missions;
    if (!d || typeof d.idx !== 'number') { try { d = JSON.parse(localStorage.getItem('koshach2_missions')); } catch (e) { d = null; } }
    var ownCold = typeof G.state.warmth !== 'number' || !!(d && d.ownCold);
    M = O({ idx: 0, task: 0, done: 0, fish: G.state.goldFish || 0, inv: {}, min: false, mintT: 0 }, d || {});
    M.ownCold = ownCold; M.loan = null; M.pending = false;
  }

  window.initMissions = function () {
    G = window.GAME; T = window.THREE || (G && G.THREE);
    if (!G || !G.scene || !G.player || !T) { console.error('[missions] Нужны window.THREE, GAME.scene и GAME.player'); return false; }
    G.state = G.state || {};
    if (ready) return true;
    root = new T.Group(); root.name = 'kf-missions-root'; G.scene.add(root);
    groundY = ppos().y;
    loadData();
    buildHud(); marker = buildMarker(); hookCamera();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    ready = true;
    applyGear(); save(); beginMission();
    return true;
  };

  window.updateMissions = function (dt) {
    if (!ready || G.state.paused) return;
    if (dt > 1) dt /= 1000;
    dt = Math.min(Math.max(dt || 0.016, 0), 0.05);
    // основная игра загрузила другое сохранение
    if (G.state.missions && G.state.missions !== saveRef) { loadData(); closeDialog(); applyGear(); save(); beginMission(); }
    var me = ppos(), locked = !!(cine || dialog || shopEl || finalEl);
    G.state.cutscene = !!cine; G.state.inputLocked = locked;
    msgCool -= dt; updateFx(dt);
    if (locked) {
      if (!lockPos) lockPos = me.clone(); else me.copy(lockPos);
      if (cine) updateCine(dt);
      marker.visible = false; queue = {}; last = null; air = false;
      return;
    }
    lockPos = null;

    // прыжок и приземление
    var p = G.player, onGround = typeof p.onGround === 'boolean' ? p.onGround : (typeof p.isGrounded === 'boolean' ? p.isGrounded : null);
    wasAir = air;
    if (onGround === null) { if (me.y < groundY || (last && Math.abs(me.y - last.y) < 0.001 && !keys.Space)) groundY = me.y; air = me.y > groundY + 0.2; }
    else { air = !onGround; if (onGround) groundY = me.y; }
    landed = wasAir && !air;

    updateGear(dt);
    for (var i = distractors.length - 1; i >= 0; i--) {
      var d = distractors[i]; d.life -= dt; d.t += dt;
      if (d.type === 'windmouse') { d.dir += rnd(-4, 4) * dt; d.obj.position.x += Math.sin(d.dir) * 2.2 * dt; d.obj.position.z += Math.cos(d.dir) * 2.2 * dt; d.obj.rotation.y = d.dir; if (flat(d.obj.position, d.from) > 4) d.dir = Math.atan2(d.from.x - d.obj.position.x, d.from.z - d.obj.position.z); }
      if (d.type === 'laser') { var f = forward(); d.obj.position.set(me.x + f.x * 2.5 + Math.sin(d.t * 5) * 0.3, groundY, me.z + f.z * 2.5 + Math.cos(d.t * 4) * 0.3); }
      if (d.life <= 0) { remove(d.obj); distractors.splice(i, 1); }
    }
    if (bonusFish && bonusFish.visible) {
      bonusFish.rotation.y += dt * 2;
      if (flat(me, bonusFish.position) < 0.8) { bonusFish.visible = false; addFish(3); burst(bonusFish.position, 0xffd23f); subtitle('🐟 Найдена бонусная Золотая рыбка! +3', 2.5); save(); }
    }

    if (M.pending) { M.pending = false; beginMission(); }
    else if (cur) {
      cur.prompt = ''; cur.count = '';
      if (step(cur.run, dt)) completeTask();
    }
    updateMarker(dt);
    hudTimer -= dt;
    if (hudTimer <= 0 || Object.keys(queue).length) { hudTimer = 0.15; renderHud(); }
    queue = {}; landed = false;
    last = me.clone();
  };

  window.openShop = openShop;

  window.resetMissions = function () {
    try { localStorage.removeItem('koshach2_missions'); } catch (e) { /* нет доступа */ }
    if (!ready) return;
    endCine(); closeDialog(); closeShop();
    delete G.state.missions; G.state.goldFish = 0; loadData(); save(); beginMission();
  };

  // Для отладки и тестов
  window.missionsDebug = {
    state: function () { return M; },
    target: function () { return cur && cur.target; },
    run: function () { var r = cur && cur.run; return r && (r.sub || r); },
    busy: function () { return { cine: !!cine, dialog: !!dialog }; },
    skipTask: function () { if (ready && cur) { endCine(); closeDialog(); completeTask(); } }
  };
})();
