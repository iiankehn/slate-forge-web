import {paperDimensions} from './paper-sizes.mjs';
import {ODT_PAGE_FORMATS,formatPageNumber} from './page-numbering.mjs';
import {sectionFurniture,sectionGeometry,sectionNumbering} from './sections.mjs';
import {normalizeLayout} from './document-model.mjs';
// Native ODF master pages keep document typography and support scoped paper/margins.
// Sections can change orientation and plain header/footer furniture.
export function odtPages(input,escape){const base=normalizeLayout(input),pages=[{name:'Standard',layout:base}],keys=new Map();
 const key=layout=>JSON.stringify([layout.size,layout.margin,layout.orientation,layout.header,layout.footer,layout.pageNumbers,layout.pageNumberStyle||'decimal']);keys.set(key(base),'Standard');
 function master(attrs,parent='Standard'){const inherited=pages.find(page=>page.name===parent)?.layout||base,layout=normalizeLayout({...base,pageNumberStyle:inherited.pageNumberStyle||'decimal',orientation:attrs.orientation,...sectionGeometry(attrs,inherited),...sectionNumbering(attrs,inherited),...sectionFurniture(attrs,inherited)}),signature=key(layout);if(keys.has(signature))return keys.get(signature);if(pages.length>=100)throw Error('ODT supports up to 100 section page designs.');const name='ForgeMaster'+pages.length;pages.push({name,layout});keys.set(signature,name);return name}
 function xml(){const layouts=[],masters=[];for(const [index,{name,layout}]of pages.entries()){const paper=paperDimensions(layout.size),[width,height]=layout.orientation==='landscape'?[paper[1],paper[0]]:paper,page=index?'ForgePage'+index:'ForgePage';layouts.push(`<style:page-layout style:name="${page}"><style:page-layout-properties fo:page-width="${width}mm" fo:page-height="${height}mm" style:print-orientation="${layout.orientation}"${layout.pageNumberStyle?' style:num-format="'+ODT_PAGE_FORMATS[layout.pageNumberStyle]+'"'+(layout.pageNumberStyle.endsWith('Letter')?' style:num-letter-sync="true"':''):''} fo:margin="${layout.margin}mm"/></style:page-layout>`);if(!index&&base.pageNumbers&&base.hideFirstPageNumber){
   masters.push(`<style:master-page style:name="Cover" style:page-layout-name="${page}" style:next-style-name="${name}"><style:footer><text:p/></style:footer></style:master-page>`);
  }
  masters.push(`<style:master-page style:name="${name}" style:page-layout-name="${page}">${layout.header?'<style:header><text:p>'+escape(layout.header)+'</text:p></style:header>':''}${layout.footer||layout.pageNumbers?'<style:footer><text:p>'+escape(layout.footer)+(layout.pageNumbers?(layout.footer?' ':'')+'<text:page-number text:select-page="current"'+(layout.pageNumberStyle?' style:num-format="'+ODT_PAGE_FORMATS[layout.pageNumberStyle]+'"'+(layout.pageNumberStyle.endsWith('Letter')?' style:num-letter-sync="true"':''):'')+'>'+formatPageNumber(1,layout.pageNumberStyle||'decimal')+'</text:page-number>':'')+'</text:p></style:footer>':''}</style:master-page>`)}return {layouts:layouts.join(''),masters:masters.join('')}}
 return {master,xml};
}
