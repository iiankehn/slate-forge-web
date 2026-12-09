// Millimetres in portrait order. Preserve existing names in saved layout records.
export const PAPER_SIZES=Object.freeze({A4:Object.freeze([210,297]),Letter:Object.freeze([215.9,279.4]),Legal:Object.freeze([215.9,355.6])});
export function isPaperSize(value){return typeof value==='string'&&Object.hasOwn(PAPER_SIZES,value)}
export function paperDimensions(value){return PAPER_SIZES[isPaperSize(value)?value:'A4']}
// Native files use points or twips; callers keep their existing unit tolerances.
export function paperFromDimensions(width,height,unitsPerMM=1,tolerance=.1,integerUnits=false){if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;const short=Math.min(width,height),long=Math.max(width,height);return Object.keys(PAPER_SIZES).find(name=>{const [w,h]=paperDimensions(name).map(mm=>integerUnits?Math.round(mm*unitsPerMM):mm*unitsPerMM);return Math.abs(short-w)<tolerance&&Math.abs(long-h)<tolerance})||null}
