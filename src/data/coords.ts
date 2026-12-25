export interface GeoPoint {
  lat: number;
  lon: number;
  cityQuery: string;
}

/**
 * Exact coordinates for all 24 curated destinations so weekend weather forecasts
 * load directly via Open-Meteo without extra geocoding round-trips.
 */
export const DESTINATION_COORDS: Record<string, GeoPoint> = {
  'yuxian-hebei': { lat: 39.84, lon: 114.57, cityQuery: '蔚县' },
  'daixian-shanxi': { lat: 39.07, lon: 112.96, cityQuery: '代县' },
  'xinglong-hebei': { lat: 40.42, lon: 117.51, cityQuery: '兴隆' },
  'duolun-neimenggu': { lat: 42.20, lon: 116.48, cityQuery: '多伦' },
  'quzhou-zhejiang': { lat: 28.94, lon: 118.87, cityQuery: '衢州' },
  'ninghai-zhejiang': { lat: 29.29, lon: 121.43, cityQuery: '宁海' },
  'jixi-anhui': { lat: 30.07, lon: 118.59, cityQuery: '绩溪' },
  'songyang-zhejiang': { lat: 28.45, lon: 119.48, cityQuery: '松阳' },
  'jingxian-anhui': { lat: 30.69, lon: 118.41, cityQuery: '泾县' },
  'xinghua-jiangsu': { lat: 32.91, lon: 119.85, cityQuery: '兴化' },
  'shanwei-guangdong': { lat: 22.79, lon: 115.37, cityQuery: '汕尾' },
  'kaiping-guangdong': { lat: 22.38, lon: 112.70, cityQuery: '开平' },
  'meizhou-dapu-guangdong': { lat: 24.35, lon: 116.69, cityQuery: '大埔' },
  'dongshan-north-fujian': { lat: 23.70, lon: 117.43, cityQuery: '东山岛' },
  'yaan-wangyu-sichuan': { lat: 29.98, lon: 103.00, cityQuery: '雅安' },
  'langzhong-sichuan': { lat: 31.56, lon: 105.98, cityQuery: '阆中' },
  'hongya-gaomiao-sichuan': { lat: 29.91, lon: 103.37, cityQuery: '洪雅' },
  'songgai-chongqing': { lat: 29.04, lon: 105.89, cityQuery: '永川' },
  'chibi-yangloudong-hubei': { lat: 29.72, lon: 113.90, cityQuery: '赤壁' },
  'luotian-hubei': { lat: 30.78, lon: 115.40, cityQuery: '罗田' },
  'hancheng-shaanxi': { lat: 35.47, lon: 110.44, cityQuery: '韩城' },
  'liuba-shaanxi': { lat: 33.61, lon: 106.92, cityQuery: '留坝' },
  'liyang-nan-jiangsu': { lat: 31.42, lon: 119.48, cityQuery: '溧阳' },
  'ruyuan-guangdong': { lat: 24.78, lon: 113.28, cityQuery: '乳源' },
  'chongzhou-daoming-sichuan': { lat: 30.63, lon: 103.67, cityQuery: '崇州' },
  'jinyun-heyang-zhejiang': { lat: 28.66, lon: 120.09, cityQuery: '缙云' },
  'zushan-banchangyu-hebei': { lat: 40.15, lon: 119.56, cityQuery: '秦皇岛' },
  'xingshan-hubei': { lat: 31.35, lon: 110.75, cityQuery: '兴山' },
  'rucheng-chenzhou-hunan': { lat: 25.55, lon: 113.68, cityQuery: '汝城' },
  'jianshui-yunnan': { lat: 23.62, lon: 102.82, cityQuery: '建水' },
  'wuyi-fuding-fujian': { lat: 27.32, lon: 120.22, cityQuery: '福鼎' },
};
