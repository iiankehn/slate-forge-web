// The bounded shared dialect for preview, ODF and Word footer page fields.
export const PAGE_NUMBER_STYLES=Object.freeze(['decimal','lowerRoman','upperRoman','lowerLetter','upperLetter']);
export const ODT_PAGE_FORMATS=Object.freeze({decimal:'1',lowerRoman:'i',upperRoman:'I',lowerLetter:'a',upperLetter:'A'});
export const isPageNumberStyle=value=>typeof value==='string'&&PAGE_NUMBER_STYLES.includes(value);
export function odtPageNumberStyle(value,letterSync=''){const style=Object.keys(ODT_PAGE_FORMATS).find(key=>ODT_PAGE_FORMATS[key]===(value||'1'));return style&&(style.endsWith('Letter')?['true','1'].includes(letterSync):['','false','0'].includes(letterSync))?style:undefined;}
export function formatPageNumber(number,style='decimal'){
 if(!Number.isInteger(number)||number<1||number>20000||!isPageNumberStyle(style))throw Error('Unsupported page-number value or style.');
 if(style==='decimal')return String(number);
 let result='';if(style.endsWith('Letter')){result=String.fromCharCode(65+(number-1)%26).repeat(Math.ceil(number/26));return style==='lowerLetter'?result.toLowerCase():result;}
 let n=number;for(const [value,text]of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]){result+=text.repeat(Math.floor(n/value));n%=value;}return style==='lowerRoman'?result.toLowerCase():result;
}
