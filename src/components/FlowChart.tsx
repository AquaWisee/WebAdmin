import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { FlowSeries } from '../types/dashboard';

export interface ZoneSeriesItem {
  zoneId: string;
  zoneName: string;
  color: string;
  series: FlowSeries | null;
}

interface FlowChartProps {
  items: ZoneSeriesItem[];
  loading: boolean;
}

const CHART_HEIGHT = 170;
const CHART_WIDTH = 640;
const PAD_LEFT = 42;
const PAD_RIGHT = 14;
const PAD_TOP = 14;
const PAD_BOTTOM = 26;

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function FlowChart({ items, loading }: FlowChartProps) {
  const allPoints = items.flatMap((item) => item.series?.points ?? []);

  if (loading && allPoints.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>Loading 2-hour flow series...</Text>
      </View>
    );
  }

  if (allPoints.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          No flow readings recorded in the last 2 hours.
        </Text>
      </View>
    );
  }

  const timestamps = allPoints.map((p) => new Date(p.t).getTime());
  const minT = Math.min(...timestamps);
  const maxT = Math.max(...timestamps);
  const spanT = Math.max(maxT - minT, 60_000);

  const rawMaxY = Math.max(...allPoints.map((p) => p.avgFlowLpm), 4);
  const maxY = Math.ceil(rawMaxY / 2) * 2;
  const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const mapX = (t: number) => PAD_LEFT + ((t - minT) / spanT) * plotW;
  const mapY = (v: number) => PAD_TOP + plotH - (Math.min(v, maxY) / maxY) * plotH;

  const yTicks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];
  const xTicks = [minT, minT + spanT * 0.33, minT + spanT * 0.66, maxT];

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          2-hour flow series loaded ({allPoints.length} data points).
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.chartWrap}>
      {React.createElement(
        'svg',
        {
          viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`,
          style: { width: '100%', height: 170, display: 'block' },
        },
        // Horizontal grid lines + Y labels
        yTicks.map((val, idx) => {
          const y = mapY(val);
          return React.createElement(
            'g',
            { key: `y-${idx}` },
            React.createElement('line', {
              x1: PAD_LEFT,
              y1: y,
              x2: CHART_WIDTH - PAD_RIGHT,
              y2: y,
              stroke: '#E2E8F0',
              strokeWidth: 1,
            }),
            React.createElement(
              'text',
              {
                x: PAD_LEFT - 6,
                y: y + 3,
                textAnchor: 'end',
                fontSize: 10,
                fill: '#94A3B8',
              },
              `${Math.round(val)} L/m`
            )
          );
        }),
        // X labels
        xTicks.map((ts, idx) =>
          React.createElement(
            'text',
            {
              key: `x-${idx}`,
              x: mapX(ts),
              y: CHART_HEIGHT - 6,
              textAnchor: idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle',
              fontSize: 10,
              fill: '#94A3B8',
            },
            formatTimeShort(new Date(ts).toISOString())
          )
        ),
        // Series lines
        items.map((item) => {
          const pts = item.series?.points ?? [];
          if (pts.length === 0) return null;
          const d = pts
            .map((p, i) => {
              const x = mapX(new Date(p.t).getTime()).toFixed(1);
              const y = mapY(p.avgFlowLpm).toFixed(1);
              return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
            })
            .join(' ');
          return React.createElement('path', {
            key: item.zoneId,
            d,
            fill: 'none',
            stroke: item.color,
            strokeWidth: 2,
            strokeLinejoin: 'round',
            strokeLinecap: 'round',
          });
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chartWrap: {
    marginTop: 8,
    width: '100%',
  },
  emptyBox: {
    height: 150,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    padding: 16,
  },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
});
