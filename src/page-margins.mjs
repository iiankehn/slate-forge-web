export const MIN_PAGE_MARGIN=5,MAX_PAGE_MARGIN=50;
export function pageMargin(value){if(!['number','string'].includes(typeof value)||typeof value==='string'&&!value.trim())return null;const mm=Number(value);return Number.isFinite(mm)&&mm>=MIN_PAGE_MARGIN&&mm<=MAX_PAGE_MARGIN?Math.round(mm*1000)/1000:null}
// Native point/twip rounding must not change legacy presets or reject a boundary.
export function nativePageMargin(value,tolerance=.01){if(!Number.isFinite(value)||value<MIN_PAGE_MARGIN-tolerance||value>MAX_PAGE_MARGIN+tolerance)return null;const preset=[5,15,22,25.4,30,50].find(mm=>Math.abs(mm-value)<=tolerance);return preset??pageMargin(value)}
