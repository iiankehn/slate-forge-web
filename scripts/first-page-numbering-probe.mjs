import fs from 'node:fs';
import {Packer,Footer,Paragraph} from 'docx';
import {strFromU8,strToU8,unzipSync,zipSync} from 'fflate';
import {buildDocx} from '../src/docx-export.mjs';

const report={type:'doc',content:[
  {type:'paragraph',content:[{type:'text',text:'Cover page'}]},
  {type:'pageBreak'},
  {type:'paragraph',content:[{type:'text',text:'Report body'}]}
]};
const settings={pageNumbers:true};
const bytes=await Packer.toBuffer(buildDocx(report,settings,'Two-page report'));
const parts=unzipSync(bytes);
const put=(name,update)=>{parts[name]=strToU8(update(strFromU8(parts[name])))};
put('word/document.xml',xml=>xml.replace(/(<w:footerReference[^>]*\/>)/,
  '$1<w:footerReference w:type="first" r:id="rIdCoverFooter"/>').replace('</w:sectPr>','<w:titlePg/></w:sectPr>'));
put('word/_rels/document.xml.rels',xml=>xml.replace('</Relationships>',
  '<Relationship Id="rIdCoverFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footerCover.xml"/></Relationships>'));
put('[Content_Types].xml',xml=>xml.replace('</Types>',
  '<Override PartName="/word/footerCover.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'));
parts['word/footerCover.xml']=strToU8('<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p/></w:ftr>');
fs.writeFileSync(process.argv[2],zipSync(parts));
