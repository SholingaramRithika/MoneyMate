import { useTheme } from '../../context/ThemeContext';

// Recharts writes these straight into SVG attributes, where CSS variables do not
// resolve, so the colours are chosen per theme here.
export function useChartTheme() {
  const { resolved } = useTheme();
  return resolved === 'dark'
    ? {
        grid: 'rgba(148,163,184,0.12)',
        tick: '#8a9ab4',
        cursor: 'rgba(148,163,184,0.08)',
        tooltipBg: '#132019',
        tooltipBorder: 'rgba(190,220,205,0.2)',
        fg: '#eef6f2',
        primary: '#3fcf9a',
        secondary: '#e2c27e',
        positive: '#3fd39c',
        negative: '#ff8a96',
      }
    : {
        grid: 'rgba(15,23,42,0.07)',
        tick: '#5b6f66',
        cursor: 'rgba(10,122,87,0.06)',
        tooltipBg: '#ffffff',
        tooltipBorder: '#dbe6df',
        fg: '#0b1d17',
        primary: '#0a7a57',
        secondary: '#c9a96e',
        positive: '#0c7d55',
        negative: '#c2255c',
      };
}

// MoneyMate chart palette: emerald family, champagne gold and sage, with muted neutrals for overflow slices.
export const CHART_PALETTE = ['#0a7a57', '#c9a96e', '#2a9d8f', '#e9c46a', '#6fbf9b', '#264653', '#d4a373', '#8ab17d', '#9aa5a0', '#bc6c6c'];
