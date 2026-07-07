// 內建燈具庫種子資料 — 逐列照抄《燈光點位規劃工具-MVP設計.md》§8.1 表格，欄位名照 domain/types.ts。
// lumen 全為業界參考值，非萊廷實測值，逐筆加註 TODO；UI 需顯示「參考值」。
// id 用固定字串 'seed-01' ~ 'seed-10'，方便 AI 匯入時比對／除錯。
//
// 【規格未定義、自行決定】表格第 7、10 列原文只有單一名稱（無法拆出 series/styleName 兩欄），
// 為符合 FixtureType 兩欄位皆必填，series 取表格原文全字（逐字照抄）、styleName 補「標準款」。
import type { FixtureType } from '../domain/types'

export const seedFixtures: FixtureType[] = [
  {
    id: 'seed-01',
    shape: 'point',
    series: '輕智能系列',
    styleName: '防眩弧面款',
    holeMm: 95,
    watt: 18,
    lumen: 1600, // TODO: 待萊廷提供實際值
    beamType: '擴散型',
    beamAngle: 100,
    colorControl: '遙控調色',
    minCeilingDepthCm: 15,
    dotColor: '#D4AF37', // 金
    saleUnit: '只',
  },
  {
    id: 'seed-02',
    shape: 'point',
    series: '輕智能系列',
    styleName: '投射款',
    holeMm: 55,
    watt: 7,
    lumen: 500, // TODO: 待萊廷提供實際值
    beamType: '集中型',
    beamAngle: 24,
    colorControl: '遙控調色',
    minCeilingDepthCm: 10,
    dotColor: '#FF8C1A', // 橙
    saleUnit: '只',
  },
  {
    id: 'seed-03',
    shape: 'point',
    series: '輕智能系列',
    styleName: '高亮透鏡A款',
    holeMm: 75,
    watt: 10,
    lumen: 900, // TODO: 待萊廷提供實際值
    beamType: '集中型',
    beamAngle: 38,
    colorControl: '遙控調色',
    minCeilingDepthCm: 12,
    dotColor: '#FF4136', // 紅
    saleUnit: '只',
  },
  {
    id: 'seed-04',
    shape: 'point',
    series: '防眩嵌燈',
    styleName: '深杯可調角款',
    holeMm: 75,
    watt: 12,
    lumen: 1000, // TODO: 待萊廷提供實際值
    beamType: '集中型',
    beamAngle: 24,
    colorControl: '開關切色',
    minCeilingDepthCm: 15,
    dotColor: '#B15EFF', // 紫
    saleUnit: '只',
  },
  {
    id: 'seed-05',
    shape: 'point',
    series: '可轉向嵌燈',
    styleName: '標準款',
    holeMm: 95,
    watt: 12,
    lumen: 1100, // TODO: 待萊廷提供實際值
    beamType: '集中型',
    beamAngle: 38,
    colorControl: '開關切色',
    minCeilingDepthCm: 10,
    dotColor: '#2ECC71', // 綠
    saleUnit: '只',
  },
  {
    id: 'seed-06',
    shape: 'point',
    series: '泛光嵌燈',
    styleName: '廚房白光款',
    holeMm: 120,
    watt: 18,
    lumen: 1800, // TODO: 待萊廷提供實際值
    beamType: '擴散型',
    beamAngle: 100,
    colorControl: '固定色溫',
    minCeilingDepthCm: 12,
    dotColor: '#3B9EFF', // 藍
    saleUnit: '只',
  },
  {
    id: 'seed-07',
    shape: 'point',
    series: '超薄泛光嵌燈',
    styleName: '標準款',
    holeMm: 95,
    watt: 10,
    lumen: 900, // TODO: 待萊廷提供實際值
    beamType: '擴散型',
    beamAngle: 100,
    colorControl: '開關切色',
    minCeilingDepthCm: 10,
    dotColor: '#FFE14D', // 黃
    saleUnit: '只',
  },
  {
    id: 'seed-08',
    shape: 'point',
    series: '泛光嵌燈',
    styleName: '大尺寸款',
    holeMm: 155,
    watt: 12,
    lumen: 1100, // TODO: 待萊廷提供實際值
    beamType: '擴散型',
    beamAngle: 100,
    colorControl: '固定色溫',
    minCeilingDepthCm: 12,
    dotColor: '#FF6FB5', // 粉
    saleUnit: '只',
  },
  {
    id: 'seed-09',
    shape: 'line',
    series: '鋁條燈',
    styleName: 'SMD 12V（燈帶+鋁槽）',
    watt: 10, // 每米
    lumen: 800, // 每米。TODO: 待萊廷提供實際值
    beamType: '擴散型',
    colorControl: '開關切色',
    minCeilingDepthCm: 0,
    dotColor: '#22D3EE', // 青
    saleUnit: '包',
    packLengthM: 10,
  },
  {
    id: 'seed-10',
    shape: 'line',
    series: '磁吸軌道燈組',
    styleName: '標準款',
    watt: 12, // 每米
    lumen: 900, // 每米。TODO: 待萊廷提供實際值
    beamType: '集中型',
    colorControl: '開關切色',
    minCeilingDepthCm: 0,
    dotColor: '#F2F2F2', // 白
    saleUnit: '式',
  },
]
