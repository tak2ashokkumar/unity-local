/**
 * ECharts option builders for the SD-WAN dashboard (port of the mockup's chart engine).
 * Pure functions: rows in, EChartsOption out.
 */
import { EChartsOption } from 'echarts';
import { BarChart, CustomChart, GaugeChart, HeatmapChart, LineChart, PieChart, RadarChart, ScatterChart } from 'echarts/charts';
import {
  DataZoomComponent, GraphicComponent, GridComponent, LegendComponent, RadarComponent, TitleComponent, TooltipComponent,
  VisualMapComponent
} from 'echarts/components';
import { graphic } from 'echarts/core';
import { SDWAN_CHART_WINDOW, SDWAN_COLORS as C, SDWAN_SERIES_COLORS } from './sdwan-dashboard.const';

/** Every chart / component the dashboard uses, registered once per chart instance. */
export const SDWAN_CHART_EXTENSIONS = [
  TitleComponent, TooltipComponent, GridComponent, LegendComponent, GraphicComponent, VisualMapComponent,
  DataZoomComponent, RadarComponent, BarChart, LineChart, PieChart, ScatterChart, GaugeChart, HeatmapChart,
  RadarChart, CustomChart
];

const AXIS_TEXT = { fontSize: 9.5, color: '#718096' };
const TOOLTIP_TEXT = { fontSize: 11 };
const SPLIT_LINE = { lineStyle: { color: '#f1f5f9' } };
const AXIS_LINE = { lineStyle: { color: '#e2e8f0' } };

export interface SdwanBarSeries {
  name: string;
  data: (number | null)[];
  stack?: string;
  color?: string;
  colorFn?: (value: number, index: number) => string;
}

export interface SdwanLineSeries {
  name: string;
  data: (number | null)[];
  color?: string;
}

export interface SdwanDonutSlice {
  name: string;
  value: number;
  color: string;
}

export interface SdwanScatterPoint {
  x: number;
  y: number;
  size: number | null;
  label: string;
  group: string;
  color: string;
}

export interface SdwanGanttTask {
  name: string;
  start: number;
  end: number;
  color: string;
  note?: string;
}

export const STATUS_PIECES = [
  { value: 0, label: 'Down / Fail', color: '#dc2626' },
  { value: 50, label: 'Degraded', color: '#f59e0b' },
  { value: 85, label: 'Cloud Managed', color: '#60a5fa' },
  { value: 100, label: 'Up / OK', color: '#16a34a' }
];

export const STATUS_FMT = (v: number | null) => v == null ? 'N/A'
  : v === 100 ? 'OK' : v === 85 ? 'Cloud' : v === 50 ? 'Degraded' : 'Down';

/**
 * Scroll window for long category axes so live fleets larger than the mockup stay readable.
 * Returns the dataZoom config and the grid padding it needs.
 */
function categoryWindow(count: number, axis: 'x' | 'y'): { dataZoom?: any[]; pad: number } {
  if (count <= SDWAN_CHART_WINDOW) {
    return { pad: 0 };
  }
  const axisKey = axis === 'x' ? 'xAxisIndex' : 'yAxisIndex';
  const slider: any = {
    type: 'slider', [axisKey]: 0, startValue: 0, endValue: SDWAN_CHART_WINDOW - 1,
    showDetail: false, brushSelect: false, zoomLock: true, borderColor: '#e2e8f0',
    fillerColor: 'rgba(55,138,216,0.15)', handleSize: 0, showDataShadow: false
  };
  if (axis === 'x') {
    Object.assign(slider, { height: 10, bottom: 2 });
  } else {
    Object.assign(slider, { width: 10, right: 2 });
  }
  return {
    dataZoom: [slider, { type: 'inside', [axisKey]: 0, zoomOnMouseWheel: false, moveOnMouseWheel: true, moveOnMouseMove: true }],
    pad: 14
  };
}

export function barChart(cats: string[], series: SdwanBarSeries[], o: {
  horizontal?: boolean; rotate?: number; unit?: string; max?: number; legend?: boolean; label?: boolean;
} = {}): EChartsOption {
  const horiz = !!o.horizontal;
  const win = categoryWindow(cats.length, horiz ? 'y' : 'x');
  const cat: any = {
    type: 'category', data: cats,
    axisLabel: {
      ...AXIS_TEXT, interval: 0, rotate: horiz ? 0 : (o.rotate == null ? 30 : o.rotate),
      width: horiz ? 95 : 75, overflow: 'truncate'
    },
    axisTick: { show: false }, axisLine: AXIS_LINE
  };
  const val: any = {
    type: 'value', name: o.unit || '', nameTextStyle: { fontSize: 9, color: '#a0aec0' },
    axisLabel: AXIS_TEXT, splitLine: SPLIT_LINE, max: o.max
  };
  return {
    grid: {
      left: horiz ? 105 : 44, right: 16 + (horiz ? win.pad : 0), top: o.legend ? 30 : 16,
      bottom: (horiz ? 24 : (o.rotate === 0 ? 32 : 52)) + (horiz ? 0 : win.pad)
    },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, textStyle: TOOLTIP_TEXT },
    legend: o.legend ? { top: 2, itemWidth: 9, itemHeight: 9, textStyle: { fontSize: 10, color: '#64748b' } } : undefined,
    dataZoom: win.dataZoom,
    xAxis: horiz ? val : cat,
    yAxis: horiz ? cat : val,
    series: series.map((s, i) => ({
      name: s.name, type: 'bar', data: s.data, stack: s.stack,
      barMaxWidth: horiz ? 12 : 18,
      itemStyle: {
        color: s.colorFn ? ((p: any) => s.colorFn(p.value, p.dataIndex)) : (s.color || SDWAN_SERIES_COLORS[i]),
        borderRadius: s.stack ? 0 : (horiz ? [0, 3, 3, 0] : [3, 3, 0, 0])
      },
      label: o.label ? { show: true, position: horiz ? 'right' : 'top', fontSize: 9, color: '#64748b' } : undefined
    })) as any
  };
}

export function donutChart(data: SdwanDonutSlice[], o: { center?: string } = {}): EChartsOption {
  return {
    tooltip: { trigger: 'item', textStyle: TOOLTIP_TEXT },
    legend: {
      orient: 'vertical', right: 4, top: 'center', itemWidth: 9, itemHeight: 9,
      textStyle: { fontSize: 10, color: '#64748b' }
    },
    series: [{
      type: 'pie', radius: ['48%', '72%'], center: ['32%', '52%'], avoidLabelOverlap: true,
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      label: {
        show: true, position: 'center', formatter: () => o.center || '',
        fontSize: 11, fontWeight: 600, color: '#475569'
      },
      emphasis: {
        label: { show: true, fontSize: 12, fontWeight: 700, formatter: (p: any) => p.name + '\n' + p.value }
      },
      labelLine: { show: false },
      data: data.map(d => ({ name: d.name, value: d.value, itemStyle: { color: d.color } }))
    }] as any
  };
}

export function lineChart(cats: string[], series: SdwanLineSeries[], o: {
  unit?: string; max?: number; area?: boolean; legend?: boolean; rotate?: number; smooth?: boolean;
} = {}): EChartsOption {
  const win = categoryWindow(cats.length, 'x');
  return {
    grid: { left: 44, right: 18, top: o.legend === false ? 16 : 32, bottom: (o.rotate === 0 ? 32 : 54) + win.pad },
    tooltip: { trigger: 'axis', textStyle: TOOLTIP_TEXT },
    legend: o.legend === false ? undefined
      : { top: 2, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 10, color: '#64748b' } },
    dataZoom: win.dataZoom,
    xAxis: {
      type: 'category', boundaryGap: false, data: cats,
      axisLabel: { ...AXIS_TEXT, interval: 0, rotate: o.rotate == null ? 30 : o.rotate, width: 72, overflow: 'truncate' },
      axisTick: { show: false }, axisLine: AXIS_LINE
    } as any,
    yAxis: {
      type: 'value', name: o.unit || '', nameTextStyle: { fontSize: 9, color: '#a0aec0' },
      axisLabel: AXIS_TEXT, splitLine: SPLIT_LINE, max: o.max
    },
    series: series.map((s, i) => {
      const color = s.color || SDWAN_SERIES_COLORS[i];
      return {
        name: s.name, type: 'line', data: s.data, smooth: o.smooth !== false, connectNulls: false,
        symbol: 'circle', symbolSize: 5, lineStyle: { width: 2.2, color },
        itemStyle: { color, borderWidth: 1.5, borderColor: '#fff' },
        areaStyle: o.area ? { opacity: 0.12, color } : undefined
      };
    }) as any
  };
}

export function scatterChart(points: SdwanScatterPoint[], o: {
  xName?: string; yName?: string; xUnit?: string; yUnit?: string; sizeName?: string;
  xMin?: number; xMax?: number; yMin?: number; yMax?: number; sizeScale?: (size: number | null) => number;
} = {}): EChartsOption {
  const groups: { [g: string]: SdwanScatterPoint[] } = {};
  points.forEach(p => (groups[p.group || 'All'] = groups[p.group || 'All'] || []).push(p));
  return {
    grid: { left: 46, right: 18, top: 30, bottom: 38 },
    tooltip: {
      trigger: 'item', textStyle: TOOLTIP_TEXT, formatter: (p: any) => {
        const d = p.data;
        return `<b>${escapeHtml(d[3])}</b><br/>${o.xName || 'X'}: ${d[0]}${o.xUnit || ''}<br/>` +
          `${o.yName || 'Y'}: ${d[1]}${o.yUnit || ''}` + (d[4] != null && o.sizeName ? `<br/>${o.sizeName}: ${d[4]}` : '');
      }
    },
    legend: { top: 2, itemWidth: 9, itemHeight: 9, textStyle: { fontSize: 10, color: '#64748b' } },
    xAxis: {
      type: 'value', name: o.xName, nameLocation: 'middle', nameGap: 22,
      nameTextStyle: { fontSize: 9, color: '#a0aec0' }, min: o.xMin, max: o.xMax,
      axisLabel: AXIS_TEXT, splitLine: SPLIT_LINE
    },
    yAxis: {
      type: 'value', name: o.yName, nameTextStyle: { fontSize: 9, color: '#a0aec0' },
      min: o.yMin, max: o.yMax, axisLabel: AXIS_TEXT, splitLine: SPLIT_LINE
    },
    series: Object.keys(groups).map(g => ({
      name: g, type: 'scatter',
      symbolSize: (d: any[]) => o.sizeScale ? o.sizeScale(d[4]) : 12,
      itemStyle: { color: groups[g][0].color || C.blue, opacity: 0.85, borderColor: '#fff', borderWidth: 1 },
      data: groups[g].map(p => [p.x, p.y, p.size, p.label, p.size])
    })) as any
  };
}

export function gaugeChart(value: number, o: {
  min?: number; max?: number; splitNumber?: number; name?: string; bands?: [number, string][];
  valueColor?: string; suffix?: string;
} = {}): EChartsOption {
  return {
    tooltip: { show: false },
    series: [{
      type: 'gauge', startAngle: 200, endAngle: -20, min: o.min || 0, max: o.max || 100,
      center: ['50%', '62%'], radius: '92%', splitNumber: o.splitNumber || 5,
      axisLine: { lineStyle: { width: 14, color: o.bands || [[0.6, C.red], [0.8, C.orange], [1, C.green]] } },
      pointer: { width: 4, length: '62%', itemStyle: { color: '#4a5568' } },
      anchor: { show: true, size: 8, itemStyle: { color: '#4a5568' } },
      axisTick: { distance: -18, length: 4, lineStyle: { color: '#fff', width: 1 } },
      splitLine: { distance: -18, length: 14, lineStyle: { color: '#fff', width: 2 } },
      axisLabel: { distance: -4, fontSize: 8, color: '#94a3b8' },
      title: { offsetCenter: [0, '32%'], fontSize: 10, color: '#718096' },
      detail: {
        offsetCenter: [0, '6%'], fontSize: 20, fontWeight: 700, color: o.valueColor || C.blue,
        formatter: (v: number) => v + (o.suffix == null ? '%' : o.suffix)
      },
      data: [{ value, name: o.name || '' }]
    }] as any
  };
}

export function heatmapChart(xCats: string[], yCats: string[], data: [number, number, number][], o: {
  left?: number; right?: number; rotate?: number; unit?: string; min?: number; max?: number; colors?: string[];
  pieces?: typeof STATUS_PIECES; fmt?: (v: number) => string; cellFmt?: (v: number) => string; label?: boolean;
} = {}): EChartsOption {
  const win = categoryWindow(yCats.length, 'y');
  return {
    grid: { left: o.left || 96, right: (o.right || 16) + win.pad, top: 16, bottom: o.pieces ? 46 : 42 },
    tooltip: {
      position: 'top', textStyle: TOOLTIP_TEXT, formatter: (p: any) =>
        `<b>${escapeHtml(yCats[p.data[1]])}</b><br/>${xCats[p.data[0]]}: ` +
        (o.fmt ? o.fmt(p.data[2]) : p.data[2] + (o.unit || ''))
    },
    dataZoom: win.dataZoom,
    xAxis: {
      type: 'category', data: xCats, splitArea: { show: true },
      axisLabel: { ...AXIS_TEXT, interval: 0, rotate: o.rotate || 0 },
      axisTick: { show: false }, axisLine: { show: false }
    },
    yAxis: {
      type: 'category', data: yCats, splitArea: { show: true },
      axisLabel: { ...AXIS_TEXT, width: 88, overflow: 'truncate' } as any,
      axisTick: { show: false }, axisLine: { show: false }
    },
    visualMap: o.pieces
      ? {
        type: 'piecewise', pieces: o.pieces, orient: 'horizontal', left: 'center', bottom: 2,
        itemWidth: 11, itemHeight: 11, itemGap: 8, textStyle: { fontSize: 9, color: '#64748b' }
      }
      : {
        min: o.min || 0, max: o.max || 100, calculable: false, orient: 'horizontal',
        left: 'center', bottom: 2, itemWidth: 11, itemHeight: 56,
        textStyle: { fontSize: 9, color: '#64748b' },
        inRange: { color: o.colors || ['#dcfce7', '#fde68a', '#fca5a5', '#dc2626'] }
      } as any,
    series: [{
      type: 'heatmap', data,
      label: {
        show: o.label !== false, fontSize: 9, fontWeight: 600, color: '#1f2937',
        formatter: (p: any) => o.cellFmt ? o.cellFmt(p.data[2]) : p.data[2]
      },
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,.22)' } }
    }] as any
  };
}

export function lollipopChart(cats: string[], values: number[], o: {
  horizontal?: boolean; rotate?: number; unit?: string; max?: number; color?: string; name?: string;
  colorFn?: (value: number, index: number) => string; suffix?: string; symbolSize?: number;
} = {}): EChartsOption {
  const horiz = o.horizontal !== false;
  const win = categoryWindow(cats.length, horiz ? 'y' : 'x');
  const colorOf = (i: number) => o.colorFn ? o.colorFn(values[i], i) : (o.color || C.blue);
  const cat: any = {
    type: 'category', data: cats,
    axisLabel: {
      ...AXIS_TEXT, interval: 0, rotate: horiz ? 0 : (o.rotate == null ? 30 : o.rotate),
      width: horiz ? 95 : 72, overflow: 'truncate'
    },
    axisTick: { show: false }, axisLine: AXIS_LINE
  };
  const val: any = {
    type: 'value', name: o.unit || '', nameTextStyle: { fontSize: 9, color: '#a0aec0' },
    axisLabel: AXIS_TEXT, splitLine: SPLIT_LINE, max: o.max
  };
  return {
    grid: {
      left: horiz ? 100 : 44, right: (horiz ? 36 : 16) + (horiz ? win.pad : 0), top: 16,
      bottom: (horiz ? 24 : 52) + (horiz ? 0 : win.pad)
    },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, textStyle: TOOLTIP_TEXT },
    dataZoom: win.dataZoom,
    xAxis: horiz ? val : cat,
    yAxis: horiz ? cat : val,
    series: [
      {
        name: o.name || 'value', type: 'bar', data: values, barWidth: 2, silent: true,
        itemStyle: { color: '#cbd5e1' }
      },
      {
        name: o.name || 'value', type: 'scatter', symbolSize: o.symbolSize || 13,
        data: values.map((v, i) => ({
          value: horiz ? [v, i] : [i, v],
          itemStyle: { color: colorOf(i), borderColor: '#fff', borderWidth: 1.5 }
        })),
        label: {
          show: true, position: horiz ? 'right' : 'top', fontSize: 9, fontWeight: 600,
          color: '#475569', formatter: (p: any) => (horiz ? p.value[0] : p.value[1]) + (o.suffix || '')
        }
      }
    ] as any
  };
}

export function radarChart(indicators: { name: string; max: number }[],
  series: { name: string; value: number[]; color?: string }[]): EChartsOption {
  return {
    tooltip: { trigger: 'item', textStyle: TOOLTIP_TEXT },
    legend: { top: 2, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 10, color: '#64748b' } },
    radar: {
      indicator: indicators, radius: '62%', center: ['50%', '58%'],
      axisName: { fontSize: 9, color: '#718096' },
      splitLine: { lineStyle: { color: '#e8edf3' } },
      splitArea: { areaStyle: { color: ['#fbfdff', '#f4f7fa'] } },
      axisLine: { lineStyle: { color: '#e8edf3' } }
    },
    series: [{
      type: 'radar', symbolSize: 5,
      data: series.map((s, i) => {
        const color = s.color || SDWAN_SERIES_COLORS[i];
        return {
          name: s.name, value: s.value,
          lineStyle: { width: 2.2, color }, itemStyle: { color }, areaStyle: { opacity: 0.16, color }
        };
      })
    }] as any
  };
}

const monthYear = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

export function ganttChart(tasks: SdwanGanttTask[]): EChartsOption {
  const win = categoryWindow(tasks.length, 'y');
  return {
    grid: { left: 100, right: 20 + win.pad, top: 16, bottom: 30 },
    tooltip: {
      textStyle: TOOLTIP_TEXT, formatter: (p: any) => {
        const t = tasks[p.data.value[0]];
        return `<b>${escapeHtml(t.name)}</b><br/>Valid from: ${monthYear(t.start)}<br/>Expires: ${monthYear(t.end)}` +
          (t.note ? `<br/>${escapeHtml(t.note)}` : '');
      }
    },
    dataZoom: win.dataZoom,
    xAxis: {
      type: 'time', axisLabel: { ...AXIS_TEXT, formatter: (v: number) => monthYear(v), hideOverlap: true } as any,
      splitLine: SPLIT_LINE, axisLine: AXIS_LINE
    },
    yAxis: {
      type: 'category', data: tasks.map(t => t.name), inverse: true,
      axisLabel: { ...AXIS_TEXT, width: 90, overflow: 'truncate' } as any,
      axisTick: { show: false }, axisLine: { show: false }, splitLine: { show: false }
    },
    series: [{
      type: 'custom',
      renderItem: (params: any, api: any) => {
        const idx = api.value(0);
        const s = api.coord([api.value(1), idx]);
        const e = api.coord([api.value(2), idx]);
        const h = Math.max(8, api.size([0, 1])[1] * 0.42);
        const rect = graphic.clipRectByRect(
          { x: s[0], y: s[1] - h / 2, width: Math.max(2, e[0] - s[0]), height: h },
          { x: params.coordSys.x, y: params.coordSys.y, width: params.coordSys.width, height: params.coordSys.height });
        return rect && { type: 'rect', shape: rect, style: { ...api.style(), r: 3 } };
      },
      encode: { x: [1, 2], y: 0 },
      data: tasks.map((t, i) => ({ value: [i, t.start, t.end], itemStyle: { color: t.color } }))
    }] as any
  };
}

/** Remediation execution donut (no legend; the widget renders its own). */
export function remediationDonut(successful: number, failed: number): EChartsOption {
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {d}%', textStyle: TOOLTIP_TEXT },
    series: [{
      type: 'pie', radius: ['60%', '82%'], center: ['50%', '50%'], startAngle: 90, avoidLabelOverlap: false,
      label: { show: false }, labelLine: { show: false },
      itemStyle: { borderColor: '#ffffff', borderWidth: 2 },
      data: [
        { value: successful, name: 'Successful', itemStyle: { color: '#22c55e' } },
        { value: failed, name: 'Failed', itemStyle: { color: '#dc3545' } }
      ]
    }] as any
  };
}

function escapeHtml(value: unknown): string {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' } as any)[c]);
}
