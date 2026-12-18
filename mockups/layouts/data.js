/* 三版布局共用的同一份数据：雨夜车站 · 30 条台词
   en 为空 = 缺翻译；voice 为空 = 缺语音 */
window.DATA = {
  file: '雨夜车站.json',
  scenes: [
    {
      id: 's1',
      title: '第一场 · 站台',
      place: '外 · 雨夜 · 23:41',
      lines: [
        { id: 'n_0001', speaker: '旁白', head: 'none', voice: 'narr_0001', zh: '雨点砸在铁皮雨棚上，像有人不停地敲门。', en: 'Rain hammered the tin awning like someone knocking.' },
        { id: 'n_0002', speaker: '林知夏', head: 'lin_neutral.png', voice: 'lin_0002', zh: '末班车……已经走了四十分钟了吧？', en: 'The last train left forty minutes ago, hasn\'t it?' },
        { id: 'n_0003', speaker: '老周', head: 'zhou_neutral.png', voice: 'zhou_0003', zh: '别等了。这种天，调度室连灯都懒得开。', en: '' },
        { id: 'n_0004', speaker: '旁白', head: 'none', voice: 'narr_0004', zh: '站牌上的电子屏只剩一行乱码，闪两下，黑了。', en: 'The display above the sign flickered into gibberish, then went dark.' },
        { id: 'n_0005', speaker: '林知夏', head: 'lin_neutral.png', voice: 'lin_0005', zh: '你手上有伞，为什么还站在雨里？', en: 'You have an umbrella. Why are you standing in the rain?' },
        { id: 'n_0006', speaker: '老周', head: 'zhou_smoke.png', voice: '', zh: '伞是给人用的，不是给等车的人用的。', en: 'Umbrellas are for people, not for people waiting for trains.' },
        { id: 'n_0007', speaker: '林知夏', head: 'lin_soft.png', voice: 'lin_0007', zh: '……这算什么道理。', en: '' },
        { id: 'n_0008', speaker: '旁白', head: 'none', voice: 'narr_0008', zh: '远处传来铁轨的震动，很轻，像有人在很远的地方翻了个身。', en: 'Far off, the rails hummed — soft, like someone turning over in their sleep.' },
        { id: 'n_0009', speaker: '老周', head: 'zhou_neutral.png', voice: 'zhou_0009', zh: '听见没有。', en: 'Hear that?' },
        { id: 'n_0010', speaker: '林知夏', head: 'lin_serious.png', voice: '', zh: '听见了。可这班车不载人。', en: 'I hear it. But that train doesn\'t take passengers.' },
        { id: 'n_0011', speaker: '旁白', head: 'none', voice: 'narr_0011', zh: '车头灯切开雨幕，慢下来，又没停。', en: 'The headlight cut through the rain, slowed, and did not stop.' },
        { id: 'n_0012', speaker: '老周', head: 'zhou_neutral.png', voice: 'zhou_0012', zh: '走吧。站在这里，只会等到下一场雨。', en: '' }
      ]
    },
    {
      id: 's2',
      title: '第二场 · 售票厅',
      place: '内 · 应急灯 · 23:58',
      lines: [
        { id: 'n_0013', speaker: '旁白', head: 'none', voice: 'narr_0013', zh: '售票厅的卷帘门落了半截，里面亮着一盏应急灯。', en: 'The ticket hall\'s shutter was half down, one emergency light still on inside.' },
        { id: 'n_0014', speaker: '售票员', head: 'clerk.png', voice: '', zh: '关门了，明天六点再来。', en: 'We\'re closed. Come back at six.' },
        { id: 'n_0015', speaker: '林知夏', head: 'lin_neutral.png', voice: 'lin_0015', zh: '我们不是来买票的。', en: 'We\'re not here to buy tickets.' },
        { id: 'n_0016', speaker: '售票员', head: 'clerk.png', voice: 'clerk_0016', zh: '那更没什么好说的。', en: 'Then there\'s nothing to talk about.' },
        { id: 'n_0017', speaker: '老周', head: 'zhou_smoke.png', voice: '', zh: '借个地方避雨，十分钟。', en: 'Just ten minutes out of the rain.' },
        { id: 'n_0018', speaker: '售票员', head: 'clerk.png', voice: 'clerk_0018', zh: '……把伞收在门外。', en: '' },
        { id: 'n_0019', speaker: '旁白', head: 'none', voice: 'narr_0019', zh: '三个人挤在暖气片旁边，谁也不看谁。', en: 'Three people crowded by the radiator, avoiding each other\'s eyes.' },
        { id: 'n_0020', speaker: '林知夏', head: 'lin_soft.png', voice: 'lin_0020', zh: '你刚才为什么说“这班车不载人”？', en: 'Why did you say that train doesn\'t take passengers?' },
        { id: 'n_0021', speaker: '老周', head: 'zhou_neutral.png', voice: '', zh: '因为我坐过。', en: 'Because I\'ve ridden it.' },
        { id: 'n_0022', speaker: '旁白', head: 'none', voice: 'narr_0022', zh: '暖气片发出一声闷响，像叹了口气。', en: 'The radiator gave a dull knock, like a sigh.' }
      ]
    },
    {
      id: 's3',
      title: '第三场 · 回程',
      place: '外 · 雨渐小 · 00:20',
      lines: [
        { id: 'n_0023', speaker: '林知夏', head: 'lin_serious.png', voice: 'lin_0023', zh: '那趟车上有什么？', en: '' },
        { id: 'n_0024', speaker: '老周', head: 'zhou_neutral.png', voice: 'zhou_0024', zh: '有你不想再看一遍的东西。', en: 'Things you don\'t want to see twice.' },
        { id: 'n_0025', speaker: '旁白', head: 'none', voice: 'narr_0025', zh: '雨小了一点，路灯把水洼照成一枚一枚的硬币。', en: 'The rain thinned; streetlights turned puddles into coins.' },
        { id: 'n_0026', speaker: '林知夏', head: 'lin_neutral.png', voice: 'lin_0026', zh: '我明天还来。', en: 'I\'ll come back tomorrow.' },
        { id: 'n_0027', speaker: '老周', head: 'zhou_neutral.png', voice: 'zhou_0027', zh: '来也没用。', en: 'It won\'t help.' },
        { id: 'n_0028', speaker: '林知夏', head: 'lin_soft.png', voice: '', zh: '那我后天来。', en: 'Then I\'ll come the day after.' },
        { id: 'n_0029', speaker: '旁白', head: 'none', voice: 'narr_0029', zh: '老周笑了一下，很短，像被雨打断。', en: 'Zhou smiled — briefly, as if cut off by the rain.' },
        { id: 'n_0030', speaker: '老周', head: 'zhou_smoke.png', voice: 'zhou_0030', zh: '随你。记得带伞。', en: '' }
      ]
    }
  ]
}
