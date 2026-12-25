import { BookingHotelPick, BookingTransitLeg, Destination, OriginCity } from '../types/travel';

interface CuratedBookingEntry {
  arrivalStation: string; // e.g. "衢州站" or "宁海站"
  arrivalCity: string; // e.g. "衢州"
  hsrByOrigin?: Partial<
    Record<
      OriginCity,
      {
        fromStation: string;
        outWindow: string;
        outRef: string;
        backWindow: string;
        backRef: string;
        duration: string;
        price: string;
      }
    >
  >;
  flightFallback?: {
    airport: string;
    transferNote: string;
    price: string;
  };
  localBookingAction: string;
  hotels: BookingHotelPick[];
}

const ORIGIN_PRIMARY_STATIONS: Record<OriginCity, string> = {
  北京: '北京南/北京北/朝阳站',
  上海: '上海虹桥站',
  深圳: '深圳北站',
  广州: '广州南/广州东站',
  杭州: '杭州东站',
  南京: '南京南站',
  成都: '成都东/成都西站',
  重庆: '重庆北/重庆西站',
  武汉: '武汉/汉口站',
  西安: '西安北/西安站',
};

export const BOOKING_CATALOG: Record<string, CuratedBookingEntry> = {
  'yuxian-hebei': {
    arrivalStation: '蔚县县城（自驾直达）',
    arrivalCity: '蔚县',
    localBookingAction: '自驾直接高德导航「蔚县牌楼」；如需看暖泉打树花，提前 1 天在公众号确认当晚 19:30/20:30 场次购票。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 连锁标准',
        name: '全季酒店（张家口蔚县汽车站/牌楼周边店）或 维也纳国际酒店（蔚县店）',
        area: '蔚县县城中心区',
        roomType: '高级大床房 / 双床房（带免费停车）',
        pricePerNight: '¥210–¥290/晚',
        whyPick: '新装修隔音好、停车免费，开车去宋家庄古堡和暖泉古镇都在 20 分钟内，晚上找饭馆方便。',
        avoidNote: '不要订暖泉古镇内部无暖气/隔音差的临街老民居客栈。',
        amapQuery: '蔚县 维也纳国际酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 古城静院',
        name: '蔚州古城南门外围静谧四合院客栈（选近30天评分≥4.7）',
        area: '蔚县老城玉皇阁南侧',
        roomType: '独院标间 / 炕房（先确认独立卫浴）',
        pricePerNight: '¥190–¥270/晚',
        whyPick: '步行 5 分钟逛玉皇阁与鼓楼老粉馆，体验晋冀老院落生活气。',
        avoidNote: '下单前一定在携程/高德看近 30 天“卫生/热水”实拍差评。',
        amapQuery: '蔚县 玉皇阁 民宿',
      },
    ],
  },
  'daixian-shanxi': {
    arrivalStation: '代县西站',
    arrivalCity: '代县',
    hsrByOrigin: {
      北京: {
        fromStation: '北京北站 / 清河站',
        outWindow: '07:45–09:10 早班高铁直达',
        outRef: '参考 D1131 / G2535 档直达或忻州西/原平西同台衔接',
        backWindow: '15:30–17:30 午后返京',
        backRef: '参考下午 16 点档直达北京北/清河站',
        duration: '约 2h20m',
        price: '二等座约 ¥160–¥185',
      },
    },
    localBookingAction: '高铁落地打车 15 分钟进古城（约 ¥20）；去雁门关提前 1 晚请酒店前台约本地正规包车往返（约 ¥120/车）。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 步行逛国保',
        name: '锦江之星 / 汉庭酒店（代县边靖楼古城店）',
        area: '代县古城边靖楼步行圈',
        roomType: '舒睡大床房 / 双床房',
        pricePerNight: '¥170–¥240/晚',
        whyPick: '出门走 5 分钟直达边靖楼、阿育王塔和早点摊，热水稳、隔音有保障。',
        avoidNote: '避开国道货车经过的城郊廉价宾馆。',
        amapQuery: '代县 边靖楼 酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 代州老院',
        name: '代县古城文庙旁晋北四合院精品客栈',
        area: '代州文庙东侧静巷',
        roomType: '庭院大床房',
        pricePerNight: '¥200–¥280/晚',
        whyPick: '晚上静到只听见风吹古柏，清晨出门抢先独享空无一人的老街。',
        avoidNote: '秋冬入住务必确认空调/地暖全天开启。',
        amapQuery: '代县文庙 客栈',
      },
    ],
  },
  'quzhou-zhejiang': {
    arrivalStation: '衢州站',
    arrivalCity: '衢州',
    hsrByOrigin: {
      上海: {
        fromStation: '上海虹桥站',
        outWindow: '07:40–08:45 黄金早班直达',
        outRef: '参考 G1371 / G1321 / G1343 档（每半小时一班，优先选不停小站快车）',
        backWindow: '15:50–17:30 从容返沪',
        backRef: '参考 G1356 / G1380 档（19:30 前回虹桥）',
        duration: '约 2h15m',
        price: '二等座约 ¥174',
      },
      杭州: {
        fromStation: '杭州东站',
        outWindow: '08:15–09:30 早班直达',
        outRef: '参考 G1371 / G7375 档（班次极密，随买随走）',
        backWindow: '16:00–18:00 返杭',
        backRef: '参考下午 16–17 点档直达杭州东',
        duration: '约 1h15m',
        price: '二等座约 ¥109',
      },
      南京: {
        fromStation: '南京南站',
        outWindow: '07:50–08:50 直达或杭州东同站换乘',
        outRef: '参考 G1503 / 杭州东 15 分钟同台换乘',
        backWindow: '15:30–17:00 返宁',
        backRef: '参考下午 16 点档高铁',
        duration: '约 2h45m',
        price: '二等座约 ¥215',
      },
    },
    localBookingAction: '衢州市区全靠打车/步行即可（起步价低）；若第 2 天去龙游石窟，直接买「衢州站 → 龙游站」11 分钟高铁（¥13）最丝滑。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 逛吃零距离',
        name: '全季酒店（衢州府山公园 / 南湖广场店）',
        area: '老城区府山公园步行圈',
        roomType: '高级大床房 / 双床房',
        pricePerNight: '¥220–¥290/晚',
        whyPick: '步行 10 分钟到松园菜场、孔氏南宗家庙和水亭门，节假日也不怎么暴涨。',
        avoidNote: '不要住离老城太远的高铁新城，晚上出来吃鸭头和烤饼不方便。',
        amapQuery: '全季酒店 衢州府山',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 江景松弛',
        name: '亚朵酒店（衢州水亭门 / 西区鹿鸣公园周边店）',
        area: '衢江畔 / 鹿鸣公园周边',
        roomType: '几木大床房 / 江景双床房',
        pricePerNight: '¥280–¥360/晚',
        whyPick: '床品极舒服、安静不吵，傍晚下楼就是鹿鸣大草坪看日落吹江风。',
        avoidNote: '避开水亭门景区里临夜市酒吧的吵闹小客栈。',
        amapQuery: '亚朵酒店 衢州',
      },
    ],
  },
  'jixi-anhui': {
    arrivalStation: '绩溪北站',
    arrivalCity: '绩溪',
    hsrByOrigin: {
      上海: {
        fromStation: '上海虹桥站',
        outWindow: '07:35–08:40 杭黄高铁早班直达',
        outRef: '参考 G7309 / G7317 档直达绩溪北站',
        backWindow: '15:20–17:10 返沪',
        backRef: '参考 G7318 / G7326 档（19:30 前抵虹桥）',
        duration: '约 2h20m',
        price: '二等座约 ¥182',
      },
      杭州: {
        fromStation: '杭州东站 / 杭州西站',
        outWindow: '08:00–09:15 直达绩溪北',
        outRef: '参考 G7309 / G1509 档（直达极快）',
        backWindow: '15:40–17:30 返杭',
        backRef: '参考下午 16 点档直达杭州东/西',
        duration: '约 1h15m',
        price: '二等座约 ¥102',
      },
      南京: {
        fromStation: '南京南站',
        outWindow: '07:50–09:00 合福/宁安线直达绩溪北',
        outRef: '参考 G1661 / G7179 档直达绩溪北',
        backWindow: '15:30–17:20 返宁',
        backRef: '参考下午 16 点档直达南京南',
        duration: '约 2h00m',
        price: '二等座约 ¥145',
      },
    },
    localBookingAction: '强烈建议出发前 2 天在神州/一嗨/携程租车预订「绩溪北站取还」经济型轿车（日均 ¥120–¥150），古村间打车极难叫回程车。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 吃徽菜方便',
        name: '全季酒店（绩溪县城良安路 / 绩溪北站周边）或 绩溪国际大酒店',
        area: '绩溪县城核心区',
        roomType: '高级大床房 / 双床房',
        pricePerNight: '¥200–¥280/晚',
        whyPick: '晚上步行去扬之南路吃胡适一品锅、早起买 3 元现烤绩溪挞馃，停车超省心。',
        avoidNote: '不要花高价住龙川景区大门口的老旧旅游团宾馆。',
        amapQuery: '绩溪 县城 全季酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 徽州静村小院',
        name: '上庄古村 / 仁里古村口碑徽派民宿（放空山居系）',
        area: '绩溪上庄古村',
        roomType: '景观露台大床房',
        pricePerNight: '¥260–¥380/晚',
        whyPick: '推窗即稻田、溪水与徽派马头墙，早上 7 点出门几乎包场整座胡适故里。',
        avoidNote: '下单前核实是否可开车直达院门口（部分老巷需拖箱子走 100 米）。',
        amapQuery: '绩溪 上庄古村 民宿',
      },
    ],
  },
  'jingxian-anhui': {
    arrivalStation: '泾县站',
    arrivalCity: '泾县',
    hsrByOrigin: {
      南京: {
        fromStation: '南京南站',
        outWindow: '08:00–09:10 高铁直达泾县站',
        outRef: '参考 G1661 / G7179 档直达',
        backWindow: '15:20–17:00 返宁',
        backRef: '参考下午 16 点档直达南京南',
        duration: '约 1h30m',
        price: '二等座约 ¥108',
      },
      上海: {
        fromStation: '上海虹桥站',
        outWindow: '07:40–08:50 直达或芜湖/宣城同台换乘',
        outRef: '参考 G7176 / 经宣城换乘直达泾县站',
        backWindow: '15:00–16:40 返沪',
        backRef: '参考下午 15:30 档动车/高铁',
        duration: '约 2h45m',
        price: '二等座约 ¥185',
      },
    },
    localBookingAction: '泾县站到查济古村约 50 分钟车程，提前在携程/一嗨订「泾县站取还车」（日均 ¥130）；宣纸文化园门票提前 1 天线上购即可。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 临溪清静口碑',
        name: '查济村中后段临许溪精选客栈（近红楼桥 / 二甲祠片区）',
        area: '查济古村中后段（甩开村口大巴）',
        roomType: '临溪阳台大床房 / 双床房',
        pricePerNight: '¥180–¥270/晚',
        whyPick: '枕着许溪流水声入睡，早起 7 点推门就能拍无人的晨雾古桥。',
        avoidNote: '避开查济村口停车场边大巴团聚集的嘈杂农家乐。',
        amapQuery: '查济 红楼桥 民宿',
      },
      {
        tier: 'character',
        tierLabel: '稳妥备选 · 县城高标准',
        name: '全季酒店 / 汉庭优佳（泾县县城中心店）',
        area: '泾县城区',
        roomType: '高级大床房',
        pricePerNight: '¥190–¥250/晚',
        whyPick: '如果对古村老房隔音/潮湿敏感，住县城连锁品质最稳，晚上吃泾县焖面方便。',
        avoidNote: '住县城次日再去查济需多开 50 分钟，按个人睡眠洁癖二选一。',
        amapQuery: '泾县 全季酒店',
      },
    ],
  },
  'ninghai-zhejiang': {
    arrivalStation: '宁海站',
    arrivalCity: '宁海',
    hsrByOrigin: {
      上海: {
        fromStation: '上海虹桥站',
        outWindow: '07:50–08:55 杭深高铁直达宁海站',
        outRef: '参考 G7507 / G7541 档直达',
        backWindow: '15:40–17:20 返沪',
        backRef: '参考 G7516 / G7532 档直达虹桥',
        duration: '约 2h30m',
        price: '二等座约 ¥184',
      },
      杭州: {
        fromStation: '杭州东站',
        outWindow: '08:10–09:20 高铁直达宁海站',
        outRef: '参考 G7507 / D3101 档直达',
        backWindow: '16:00–17:40 返杭',
        backRef: '参考下午 16–17 点档直达杭州东',
        duration: '约 1h30m',
        price: '二等座约 ¥104',
      },
    },
    localBookingAction: '宁海站出站租车 2 天（日均 ¥130）串联前童古镇 + 强蛟海湾最自由；秋冬泡宁海森林温泉建议提前 1 天网购温泉票省 ¥30。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 森林温泉/县城舒适',
        name: '宁海开元名庭 / 全季酒店（宁海客运/县城中心店）',
        area: '宁海县城',
        roomType: '高级大床房 / 双床房',
        pricePerNight: '¥230–¥310/晚',
        whyPick: '距前童古镇 20 分钟、强蛟镇 30 分钟，酒店硬件好、吃海鲜排档选择多。',
        avoidNote: '避开强蛟码头边设施较旧的无电梯小旅馆。',
        amapQuery: '宁海 全季酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 山谷真温泉',
        name: '宁海森林温泉周边静谧汤屋 / 南溪温泉山庄',
        area: '深甽镇南溪森林公园',
        roomType: '山景大床房（含双人温泉更划算）',
        pricePerNight: '¥360–¥520/晚',
        whyPick: '秋冬与微雨天直接把泡汤和住宿合二为一，彻底回血。',
        avoidNote: '节假日泡池晚上 19:30 后人较多，建议 16:30 错峰先泡。',
        amapQuery: '宁海森林温泉 酒店',
      },
    ],
  },
  'shanwei-guangdong': {
    arrivalStation: '汕尾站',
    arrivalCity: '汕尾',
    hsrByOrigin: {
      深圳: {
        fromStation: '深圳北站',
        outWindow: '08:05–09:15 广汕/厦深高铁早班直达',
        outRef: '参考 D7402 / G6308 / C7282 档（半小时一班，52分钟闪电直达）',
        backWindow: '16:00–18:00 返深',
        backRef: '参考下午 16:30–17:30 档直达深圳北',
        duration: '约 52 分钟',
        price: '二等座约 ¥58',
      },
      广州: {
        fromStation: '广州东站 / 新塘站',
        outWindow: '08:00–09:20 广汕高铁直达汕尾站',
        outRef: '参考 G6489 / G6505 档直达',
        backWindow: '16:00–17:50 返穗',
        backRef: '参考下午 16:30 档直达广州东',
        duration: '约 1h30m',
        price: '二等座约 ¥115',
      },
    },
    localBookingAction: '汕尾站出站租车（日均 ¥120，跑红海湾和风车岛最自由，避免海边打车难）；出发前 24 小时一定确认是否大晴天！',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 湖景+宵夜近',
        name: '全季酒店 / 亚朵酒店（汕尾城区品清湖 / 显达广场店）',
        area: '汕尾城区品清湖沿线',
        roomType: '高级大床房 / 湖景房',
        pricePerNight: '¥240–¥360/晚',
        whyPick: '正规连锁干净不踩坑，晚上步行吃老城薄饼、牛腩火锅和菜茶极爽。',
        avoidNote: '千万避开金町湾高价但隔音差、等电梯 15 分钟的私人托管公寓！',
        amapQuery: '全季酒店 汕尾品清湖',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 海湾看日出',
        name: '红海湾遮浪半岛海景精品民宿（选带独立停车与高德≥4.7分）',
        area: '红海湾遮浪街道',
        roomType: '正面海景大床房',
        pricePerNight: '¥280–¥420/晚',
        whyPick: '早上不用赶车，9 点前散步去古堡咖啡与礁石海滩几乎无人抢机位。',
        avoidNote: '节假日溢价超 80% 时直接改回住市区更值。',
        amapQuery: '汕尾 红海湾 海景民宿',
      },
    ],
  },
  'kaiping-guangdong': {
    arrivalStation: '开平南站',
    arrivalCity: '开平',
    hsrByOrigin: {
      广州: {
        fromStation: '广州南站',
        outWindow: '08:15–09:20 江湛铁路早班直达',
        outRef: '参考 C6909 / D7453 档直达开平南站',
        backWindow: '16:00–17:40 返穗',
        backRef: '参考下午 16:30 档直达广州南',
        duration: '约 55 分钟',
        price: '二等座约 ¥65',
      },
      深圳: {
        fromStation: '深圳（经深中通道自驾 / 深圳北高铁）',
        outWindow: '08:00 避早高峰经深中通道直驱（或高铁 1h45m）',
        outRef: '自驾全程约 2h10m；高铁参考深圳北→广州南/开平南直达或同站换乘',
        backWindow: '15:00 启程避深中通道周日晚高峰',
        backRef: '周日 15:00 前过深中通道顺畅极了',
        duration: '约 2h10m',
        price: '高速费+油电人均约 ¥85',
      },
    },
    localBookingAction: '碉楼村落分散，建议深圳直接自驾或广州高铁至开平南站落地租车（日均 ¥120）；先锋天下粮仓书店免费免预约。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 塘口高审美',
        name: '开平塘口空间 / 碉民部落精品民宿（近先锋天下粮仓书店）',
        area: '塘口墟田园片区',
        roomType: '田园大床房 / 双床房',
        pricePerNight: '¥240–¥380/晚',
        whyPick: '晚上步行去旧粮仓先锋书店喝咖啡散步，安静有质感，去马降龙/仓东村都只有 15 分钟。',
        avoidNote: '避开赤坎华侨古镇景区内动辄 ¥900+ 的溢价酒店。',
        amapQuery: '开平 塘口 民宿',
      },
      {
        tier: 'character',
        tierLabel: '稳妥备选 · 城区吃烧鹅',
        name: '维也纳国际酒店 / 希尔顿欢朋（开平市区潭江边店）',
        area: '开平城区长沙街道',
        roomType: '舒适大床房',
        pricePerNight: '¥210–¥300/晚',
        whyPick: '标准星级睡眠保障，晚上去老字号吃现煲炭火黄鳝饭、马冈烧鹅超方便。',
        avoidNote: '景区周边小路夜晚较暗，回城区尽量 20 点前开回主干道。',
        amapQuery: '开平 希尔顿欢朋酒店',
      },
    ],
  },
  'meizhou-dapu-guangdong': {
    arrivalStation: '梅州西站',
    arrivalCity: '梅州',
    hsrByOrigin: {
      深圳: {
        fromStation: '深圳北站',
        outWindow: '07:50–09:00 龙龙高铁直达梅州西',
        outRef: '参考 G6352 / D7312 档（不到 2 小时直达）',
        backWindow: '15:40–17:30 返深',
        backRef: '参考下午 16 点档直达深圳北',
        duration: '约 1h48m',
        price: '二等座约 ¥165',
      },
      广州: {
        fromStation: '广州东站',
        outWindow: '08:00–09:10 高铁直达梅州西',
        outRef: '参考 G6356 / D7517 档直达',
        backWindow: '15:30–17:20 返穗',
        backRef: '参考下午 16 点档直达广州东',
        duration: '约 2h05m',
        price: '二等座约 ¥182',
      },
    },
    localBookingAction: '梅州西站出站直接租车（日均 ¥110，广深客去松口古镇与大埔百侯/花萼楼必租车）。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 吃腌面极爽',
        name: '全季酒店 / 维也纳国际酒店（梅州梅江老城 / 江南店）',
        area: '梅州市梅江区老城江边',
        roomType: '高级大床房 / 双床房',
        pricePerNight: '¥170–¥240/晚',
        whyPick: '早起步行去居民区老摊吃 ¥15 猪油腌面配三及第汤，房间大且价格感人。',
        avoidNote: '不要住远离市区的客天下人工旅游城，吃地道小吃不方便。',
        amapQuery: '梅州 梅江 全季酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 古镇慢住',
        name: '大埔百侯名镇周边安静客栈 或 大埔县城高评分酒店',
        area: '大埔县城 / 百侯古镇',
        roomType: '静谧大床房',
        pricePerNight: '¥160–¥230/晚',
        whyPick: '次日清晨不用赶路，直接悠闲逛百侯 36 条古巷和四百年土楼花萼楼。',
        avoidNote: '古镇晚上 20 点后非常安静，建议早点解决晚饭。',
        amapQuery: '大埔 县城 酒店',
      },
    ],
  },
  'langzhong-sichuan': {
    arrivalStation: '阆中站',
    arrivalCity: '阆中',
    hsrByOrigin: {
      成都: {
        fromStation: '成都东站',
        outWindow: '08:00–09:15 动车直达阆中站',
        outRef: '参考 D5116 / C752 档直达',
        backWindow: '15:30–17:30 返蓉',
        backRef: '参考下午 16 点档直达成都东',
        duration: '约 2h18m',
        price: '二等座约 ¥96',
      },
      重庆: {
        fromStation: '重庆北站',
        outWindow: '08:10–09:20 兰渝线动车直达阆中站',
        outRef: '参考 D755 / D5121 档直达',
        backWindow: '15:30–17:20 返渝',
        backRef: '参考下午 16 点档直达重庆北',
        duration: '约 2h28m',
        price: '二等座约 ¥88',
      },
    },
    localBookingAction: '阆中全程不用租车！出动车站打车 15 分钟直达古城口（约 ¥18），城内步行+过江渡船搞定全部行程。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 古城背巷静院',
        name: '花筑 / 阆中杜家客栈 / 李家大院（选古城西/南侧安静背巷老院）',
        area: '阆中古城学道街 / 武庙街静巷',
        roomType: '川北木院大床房 / 双床房',
        pricePerNight: '¥180–¥260/晚',
        whyPick: '正宗川北老四合院配桂花天井，避开中天楼热闹主街，走 3 分钟就是嘉陵江。',
        avoidNote: '不要住中天楼正十字路口临街房，白天游客脚步和叫卖声较响。',
        amapQuery: '阆中古城 杜家客栈',
      },
      {
        tier: 'character',
        tierLabel: '稳妥备选 · 现代隔音好',
        name: '全季酒店 / 丽枫酒店（阆中古城西门外店）',
        area: '古城西门步行 5 分钟圈',
        roomType: '高级大床房',
        pricePerNight: '¥190–¥250/晚',
        whyPick: '对古建木房隔音敏感的朋友闭眼选这家，打车到门口不拖行李走石板路。',
        avoidNote: '确认选“古城西门/北门附近店”，别选离古城很远的新区店。',
        amapQuery: '阆中 全季酒店',
      },
    ],
  },
  'chibi-yangloudong-hubei': {
    arrivalStation: '赤壁北站',
    arrivalCity: '赤壁',
    hsrByOrigin: {
      武汉: {
        fromStation: '武汉站',
        outWindow: '08:30–09:40 京广高铁闪电直达',
        outRef: '参考 G1109 / G1005 档（39 分钟比市内通勤还快）',
        backWindow: '15:30–17:30 返汉',
        backRef: '参考下午 16 点档直达武汉站',
        duration: '约 39 分钟',
        price: '二等座约 ¥59',
      },
    },
    localBookingAction: '赤壁北站出站可打车去羊楼洞（约 35 分钟 ¥55）或租车 2 天（¥110/天）；秋冬泡温泉提前 1 天网购龙佑温泉套票。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 市区高性价比',
        name: '全季酒店 / 维也纳酒店（赤壁市中心 / 陆水湖大道店）',
        area: '赤壁市区中心',
        roomType: '高级大床房',
        pricePerNight: '¥180–¥240/晚',
        whyPick: '吃赤壁鱼糕、瓦罐鸡汤最方便，去羊楼洞和陆水湖都顺路。',
        avoidNote: '别住赤壁古战场景区偏远老宾馆。',
        amapQuery: '赤壁 全季酒店',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 泡汤回血',
        name: '赤壁龙佑温泉度假酒店（含真温泉门票套房更划算）',
        area: '五洪山麓温泉区',
        roomType: '温泉山景房',
        pricePerNight: '¥320–¥460/晚',
        whyPick: '下午逛完羊楼洞青砖茶街直接回来泡真温泉，彻底消除一周班味。',
        avoidNote: '周六晚泡池较热闹，建议周日早上 9 点前再泡一次几乎包场。',
        amapQuery: '赤壁龙佑温泉度假区',
      },
    ],
  },
  'hancheng-shaanxi': {
    arrivalStation: '韩城站',
    arrivalCity: '韩城',
    hsrByOrigin: {
      西安: {
        fromStation: '西安站',
        outWindow: '07:55–08:50 复兴号动集直达韩城',
        outRef: '参考 C192 / C194 档直达韩城站',
        backWindow: '15:40–17:30 返西安',
        backRef: '参考 C195 / C197 档直达西安站',
        duration: '约 2h00m',
        price: '二等座约 ¥62',
      },
    },
    localBookingAction: '韩城站出站打车 10 分钟进古城（¥12）；去党家村和梁带村芮国遗址博物馆打车单程 20 分钟（¥30），完全不用自驾。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 住进静谧古城',
        name: '韩城古城文渊阁酒店 / 古城金城大街静巷客栈',
        area: '韩城古城金城大街',
        roomType: '中式大床房 / 双床房',
        pricePerNight: '¥170–¥250/晚',
        whyPick: '出门就是韩城文庙、城隍庙和花椒酸奶老店，晚上极其清静。',
        avoidNote: '避开新城偏远工业区附近快捷酒店。',
        amapQuery: '韩城古城 酒店',
      },
      {
        tier: 'character',
        tierLabel: '稳妥备选 · 现代高标准',
        name: '全季酒店 / 亚朵酒店（韩城新城区近古城南门）',
        area: '韩城古城南门外 5 分钟',
        roomType: '高级大床房',
        pricePerNight: '¥200–¥270/晚',
        whyPick: '硬件最新、早餐丰富，打车到古城南门和司马迁祠都很快。',
        avoidNote: '旺季提前 3 天订可锁定 ¥200 左右好价。',
        amapQuery: '韩城 全季酒店',
      },
    ],
  },
  'liuba-shaanxi': {
    arrivalStation: '汉中站（落地租车 1h 进留坝）',
    arrivalCity: '汉中留坝',
    hsrByOrigin: {
      西安: {
        fromStation: '西安北站',
        outWindow: '08:00–09:00 西成高铁直达汉中站（或直接自驾 3.2h）',
        outRef: '参考 D1917 / G2203 档（1h18m 到汉中站，再租车 1h 沿最美山路进留坝）',
        backWindow: '15:00 离开留坝 → 17:00 汉中站返西安',
        backRef: '参考下午 17 点档动车 18:20 到西安北',
        duration: '高铁 1h18m + 开车 1h',
        price: '高铁二等座 ¥97 + 租车日均 ¥130',
      },
      成都: {
        fromStation: '成都东站',
        outWindow: '07:50–08:50 西成高铁直达汉中站',
        outRef: '参考 D1918 / G2204 档直达汉中站',
        backWindow: '14:30 离开留坝 → 16:30 汉中站返蓉',
        backRef: '参考下午 16:30 档直达成都东',
        duration: '高铁 2h30m + 开车 1h',
        price: '高铁二等座 ¥166 + 租车日均 ¥130',
      },
    },
    localBookingAction: '去留坝高江路和张良庙必须有车，提前 3 天订「汉中高铁站取还车」；留坝书房免费进入。',
    hotels: [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 留坝老街高审美',
        name: '留坝厅老街「秦岭宿集 / 书房旁精品客栈」或 留坝县城紫柏假日酒店',
        area: '留坝厅老街步行圈',
        roomType: '山景木构大床房 / 双床房',
        pricePerNight: '¥240–¥380/晚',
        whyPick: '出门就是留坝书房与老街热面皮摊，整条老街干净到像世外桃源。',
        avoidNote: '不要盲目抢节假日 ¥1200+ 的楼房沟网红独栋，住老街性价比高三倍。',
        amapQuery: '留坝老街 民宿',
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 山谷溪流独院',
        name: '玉皇庙镇 / 火烧店镇秦岭山谷口碑民宿',
        area: '秦岭高江路沿线',
        roomType: '溪景露台房',
        pricePerNight: '¥300–¥460/晚',
        whyPick: '推窗就是秦岭水杉与四千年古银杏所在的乡间公路，夏天 22℃ 盖棉被。',
        avoidNote: '山里晚上餐饮少，建议订包含晚餐土鸡锅的民宿或提前在县城吃。',
        amapQuery: '留坝 玉皇庙 民宿',
      },
    ],
  },
};

export function buildBookingPlanForDestination(params: {
  dest?: Destination;
  destinationName: string;
  origin: OriginCity;
  startDate: string;
  endDate: string;
  days?: number;
  holidayPremiumFactor: number;
}): {
  outbound: BookingTransitLeg;
  inbound: BookingTransitLeg;
  hotels: BookingHotelPick[];
  localBookingAction: string;
} {
  const { dest, destinationName, origin, startDate, endDate, holidayPremiumFactor } = params;
  const isSameDay = params.days === 1 || startDate === endDate;
  const entry = dest ? BOOKING_CATALOG[dest.id] : undefined;
  const cleanCity =
    entry?.arrivalCity ||
    destinationName
      .split(/[·\s]/)[0]
      .replace(/^(广东|浙江|安徽|江苏|河北|山西|四川|重庆|湖北|陕西|福建|湖南|云南|内蒙古)/, '')
      .trim() ||
    destinationName;

  const access = dest ? dest.accessByOrigin[origin] || dest.fallbackAccess : undefined;
  const hsrSpec = entry?.hsrByOrigin?.[origin];

  let outbound: BookingTransitLeg;
  let inbound: BookingTransitLeg;

  if (hsrSpec) {
    outbound = {
      mode: 'hsr',
      date: startDate,
      departWindow: hsrSpec.outWindow,
      fromStation: hsrSpec.fromStation,
      toStation: entry.arrivalStation,
      recommendedCode: hsrSpec.outRef,
      duration: hsrSpec.duration,
      priceEstimate: hsrSpec.price,
      bookingTip: '点右侧直接跳 12306/携程查该日精确余票，优先选停站少、09:00 前发车的直达班次。',
      bookingSearchKeyword: `${origin}到${cleanCity}`,
    };
    inbound = {
      mode: 'hsr',
      date: endDate,
      departWindow: isSameDay ? '17:45–19:30 吃过晚饭当晚返程' : hsrSpec.backWindow,
      fromStation: entry.arrivalStation,
      toStation: hsrSpec.fromStation,
      recommendedCode: isSameDay ? '优先选 18:00–19:30 档直达返程车，当天不赶路' : hsrSpec.backRef,
      duration: hsrSpec.duration,
      priceEstimate: hsrSpec.price,
      bookingTip: isSameDay
        ? '当天往返建议早上出发前就把晚间返程票一起锁好，避免晚上没座。'
        : '选 15:30–17:30 返程最舒服，既不浪费最后一上午，晚上还能早早到家休息。',
      bookingSearchKeyword: `${cleanCity}到${origin}`,
    };
  } else if (access?.mode === 'drive') {
    outbound = {
      mode: 'drive',
      date: startDate,
      departWindow: '08:00 前出发（避开出城收费站堵点）',
      fromStation: `${origin}市区出发`,
      toStation: entry?.arrivalStation || `${cleanCity}核心片区`,
      recommendedCode: access.routeNote,
      duration: `约 ${access.durationHours}h`,
      priceEstimate: '高速+油电单程约 ¥120–¥220（2–4人平摊极划算）',
      bookingTip: '出发前加满油/充满电，直接点右侧高德导航按实时路况走。',
      bookingSearchKeyword: `${cleanCity}`,
    };
    inbound = {
      mode: 'drive',
      date: endDate,
      departWindow: isSameDay ? '17:00–18:30 看完日落当晚返程' : '14:00–15:00 启程错峰返城',
      fromStation: entry?.arrivalStation || cleanCity,
      toStation: `${origin}市区`,
      recommendedCode: isSameDay
        ? '当晚 18:30 前驶离山区/乡村路，回程一路照明好更安全'
        : '提前 2 小时避开周日 17:00–20:00 进城高速拥堵段',
      duration: `约 ${access.durationHours}h`,
      priceEstimate: '同去程',
      bookingTip: isSameDay
        ? '当天往返轻装上阵，返程前在当地打包特产带回家。'
        : '返程前先在县城吃饱午饭再上高速，一路最顺畅。',
      bookingSearchKeyword: `${origin}`,
    };
  } else if (access && access.durationHours >= 4.5) {
    outbound = {
      mode: 'flight_plus_hsr',
      date: startDate,
      departWindow: '07:30–09:30 早班机 + 落地高铁接驳',
      fromStation: `${origin}机场`,
      toStation: `${cleanCity}（经省会枢纽转动车）`,
      recommendedCode: access.routeNote,
      duration: `全程约 ${access.durationHours}h`,
      priceEstimate: '往返早订机票+动车约 ¥900–¥1600',
      bookingTip: '点右侧直接查该日期早班特价机票，落地与高铁换乘至少预留 90 分钟。',
      bookingSearchKeyword: `${origin}飞${cleanCity}`,
    };
    inbound = {
      mode: 'flight_plus_hsr',
      date: endDate,
      departWindow: '16:30–19:30 傍晚返程航班',
      fromStation: `${cleanCity} / 省会机场`,
      toStation: `${origin}机场`,
      recommendedCode: '优先选准点率高的主流航司直飞班次',
      duration: `全程约 ${access.durationHours}h`,
      priceEstimate: '含在往返机票内',
      bookingTip: '建议去返程一起买联程或早订锁价。',
      bookingSearchKeyword: `${cleanCity}飞${origin}`,
    };
  } else {
    const estHours = access?.durationHours || 2.5;
    outbound = {
      mode: 'hsr',
      date: startDate,
      departWindow: '08:00–09:15 早班直达高铁/动车',
      fromStation: ORIGIN_PRIMARY_STATIONS[origin],
      toStation: entry?.arrivalStation || `${cleanCity}站`,
      recommendedCode: access?.routeNote || `查 ${origin} → ${cleanCity} 08:00–09:30 档直达高铁/动车`,
      duration: `约 ${estHours}h`,
      priceEstimate: `二等座参考 ¥${Math.round(estHours * 72)}–¥${Math.round(estHours * 88)}`,
      bookingTip: '点右侧一键跳携程/12306查当日准确车次与余票，认准 08:00–09:15 直达车即可。',
      bookingSearchKeyword: `${origin}到${cleanCity}`,
    };
    inbound = {
      mode: 'hsr',
      date: endDate,
      departWindow: isSameDay ? '17:45–19:30 当晚直达返程' : '15:30–17:30 午后直达返程',
      fromStation: entry?.arrivalStation || `${cleanCity}站`,
      toStation: ORIGIN_PRIMARY_STATIONS[origin],
      recommendedCode: isSameDay
        ? `查 ${cleanCity} → ${origin} 18:00–19:30 档当晚直达返程班次`
        : `查 ${cleanCity} → ${origin} 15:30–17:30 档直达返程班次`,
      duration: `约 ${estHours}h`,
      priceEstimate: `二等座参考 ¥${Math.round(estHours * 72)}–¥${Math.round(estHours * 88)}`,
      bookingTip: isSameDay
        ? '当天往返建议连同早班去程一并锁票。'
        : '周日/假期最后一天下午票紧，建议和去程一起锁票。',
      bookingSearchKeyword: `${cleanCity}到${origin}`,
    };
  }

  let hotels: BookingHotelPick[];
  if (entry?.hotels && entry.hotels.length > 0) {
    hotels = entry.hotels;
  } else {
    const basePrice = dest
      ? Math.round(
          dest.metrics.normalHotelPrice +
            Math.max(0, dest.metrics.holidayHotelPrice - dest.metrics.normalHotelPrice) * holidayPremiumFactor
        )
      : 240;
    const areaText = dest?.stayArea.area || `${cleanCity}老城/核心生活区`;
    hotels = [
      {
        tier: 'steady',
        tierLabel: '首选省心 · 连锁零踩雷',
        name: `全季酒店 / 亚朵酒店 / 维也纳国际（${cleanCity}核心区口碑店）`,
        area: areaText,
        roomType: '高级大床房 / 双床房（选非临主干道静房）',
        pricePerNight: `¥${basePrice}–¥${basePrice + 80}/晚`,
        whyPick: dest?.stayArea.reason || '标准连锁床品与隔音最稳、吃本地小吃和出行都方便，绝不踩网红照骗雷。',
        avoidNote: '避开小红书“免费旅拍/管家超贴心”的高溢价置换网红民宿。',
        amapQuery: `${cleanCity} 全季酒店`,
      },
      {
        tier: 'character',
        tierLabel: '特色备选 · 在地静谧口碑',
        name: `${areaText.split('或')[0].trim()}高口碑精品民宿（筛选近30天评分≥4.7且差评少）`,
        area: areaText,
        roomType: '景观大床房 / 静巷庭院房',
        pricePerNight: dest?.stayArea.priceRange || `¥${basePrice + 40}–¥${basePrice + 140}/晚`,
        whyPick: '推窗即景、更有在地慢生活质感，适合朋友聚会喝茶发呆。',
        avoidNote: '下单前先点高德地图看实拍外景和最近 10 条中差评，确认停车与热水。',
        amapQuery: `${cleanCity} ${areaText.slice(0, 8)} 民宿`,
      },
    ];
  }

  const localBookingAction =
    entry?.localBookingAction ||
    (access?.mode === 'hsr_plus_car'
      ? `高铁抵达「${entry?.arrivalStation || `${cleanCity}站`}」后建议在一嗨/神州租车提车（提前 2 天锁车，日均约 ¥120–¥150），串点最省心。`
      : access?.mode === 'drive'
        ? `自驾全程可控，出发前 1 天核对主要景点/博物馆是否需要公众号免费预约。`
        : `当地景点集中，落地打车或步行即可，无需提前包车或报团。`);

  return {
    outbound,
    inbound,
    hotels: isSameDay ? [] : hotels,
    localBookingAction: isSameDay
      ? `当天往返免住宿、轻装出门！${localBookingAction}`
      : localBookingAction,
  };
}

/**
 * Direct booking deep-links prefilled with the user's exact travel dates & keywords!
 */
export function buildBookingLinks(params: {
  origin: string;
  destinationCity: string;
  startDate: string;
  endDate: string;
  hotelQuery?: string;
}) {
  const { origin, destinationCity, startDate, endDate, hotelQuery } = params;
  return {
    train12306: `https://kyfw.12306.cn/otn/leftTicket/init?linktypeid=dc`,
    ctripTrain: `https://trains.ctrip.com/webapp/train/list?departCity=${encodeURIComponent(
      origin
    )}&arriveCity=${encodeURIComponent(destinationCity)}&departDate=${encodeURIComponent(startDate)}`,
    ctripReturnTrain: `https://trains.ctrip.com/webapp/train/list?departCity=${encodeURIComponent(
      destinationCity
    )}&arriveCity=${encodeURIComponent(origin)}&departDate=${encodeURIComponent(endDate)}`,
    ctripFlight: `https://flights.ctrip.com/online/list/oneway-${encodeURIComponent(
      origin
    )}-${encodeURIComponent(destinationCity)}?depdate=${encodeURIComponent(startDate)}`,
    ctripHotel: `https://hotels.ctrip.com/hotels/list?keyword=${encodeURIComponent(
      hotelQuery || destinationCity
    )}&checkin=${encodeURIComponent(startDate)}&checkout=${encodeURIComponent(endDate)}`,
    amapHotel: `https://uri.amap.com/search?keyword=${encodeURIComponent(
      hotelQuery || `${destinationCity} 酒店`
    )}`,
    amapRoute: `https://uri.amap.com/search?keyword=${encodeURIComponent(destinationCity)}`,
  };
}
