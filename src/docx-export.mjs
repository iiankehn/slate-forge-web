import {redactionBarBytes,REDACTION_BAR_LABEL,REDACTION_BAR_WIDTH,REDACTION_BAR_HEIGHT} from './redaction-bar.mjs';
import {nativePageMargin} from './page-margins.mjs';
import {nestedWordSectionPlan} from './word-section-plan.mjs';
import {paperDimensions} from './paper-sizes.mjs';
import {sectionOutputDocument} from './section-output.mjs';
import {imagePlacement,imagePageSize,fitPageImage} from './image-placement.mjs';
import {needsReviewTree,wordReviewProjection,reviewHTMLSnapshot,attachReviewTree} from './docx-review-tree.mjs';
import {paragraphTextDirection} from './text-direction.mjs';
import {fontFamily} from './font-families.mjs';
import {nativeCanvasRun} from './docx-native-designs.mjs';
import {NativeBlockRevision,NativeBoundaryParagraph,NativeRevisionRow,assertExportableBlockRevisions} from './docx-block-revisions.mjs';
import {attachEditableDesigns} from './docx-designs.mjs';
import {formatAttrs,formattingSnapshot,paragraphChangeAttrs} from './format-review.mjs';
export function docxTextColor(value){if(/^#[a-f\d]{6}$/i.test(value||''))return value.slice(1);const match=/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value||'');return match&&match.slice(1).every(n=>Number(n)<=255)?match.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):null}
import {imageExportKey} from './image-shapes.mjs';
import {reviewAttrs} from './review.mjs';
import {sectionAttrs,hasSequentialColumns,sectionFurniture,sectionGeometry,sectionNumbering,validateSectionRestarts} from './sections.mjs';
import {normalizeScene,sceneKey} from './design-model.mjs';
import {XmlComponent,InsertedTextRun,DeletedTextRun,CommentRangeStart,CommentRangeEnd,CommentReference,SectionType,FootnoteReferenceRun,TableOfContents,Bookmark,Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ExternalHyperlink,ImageRun,Header,Footer,PageNumber,AlignmentType,BorderStyle,PageOrientation,LevelFormat,HorizontalPositionRelativeFrom,VerticalPositionRelativeFrom,TextWrappingType,TextWrappingSide} from 'docx';
import {noteText,tocDepth,tocStart} from './references.mjs';
import {DOCUMENT_STYLES} from './document-styles.mjs';
import {normalizeLayout} from './document-model.mjs';
import {normalizeImageDesign,normalizeTableDesign,TABLE_PALETTES,TABLE_PADDING} from './object-design.mjs';
const twips=mm=>Math.round(mm*1440/25.4);
export function docxRunProperties(marks=[],ctx={}){
  let style=marks.find(m=>m.type==='textStyle')?.attrs||{};
  let font=fontFamily(style.fontFamily,ctx.font),size=parseFloat(style.fontSize||String(ctx.defaultSize||12));
  if((style.fontSize||'').endsWith('px'))size*=.75;if(font==='system-ui')font='Arial';
  let props={font:marks.some(m=>m.type==='code')?'Courier New':font,size:Math.max(12,Math.min(192,Math.round(size*2))),bold:ctx.heading||ctx.headerCell||marks.some(m=>m.type==='bold'),italics:marks.some(m=>m.type==='italic'),strike:marks.some(m=>m.type==='strike')};
  if(marks.some(m=>m.type==='superscript'))props.superScript=true;if(marks.some(m=>m.type==='subscript'))props.subScript=true;
  if(marks.some(m=>m.type==='underline'))props.underline={};
  if(marks.some(m=>m.type==='highlight'))props.highlight='yellow';
  if(ctx.defaultColor)props.color=ctx.defaultColor;if(ctx.headerCell)props.color=ctx.headerColor;if(docxTextColor(style.color))props.color=docxTextColor(style.color);
 return props;
}
function runs(nodes=[],ctx){return nodes.flatMap(n=>{
  if(n.type==='commentAnchor'){const entry=ctx.commentRanges.get(reviewAttrs(n.attrs).id);return entry?[new TextRun({children:[new CommentReference(entry.id)]})]:[]}
  if(n.type==='footnote'){const id=++ctx.referenceCounters.noteIndex;ctx.footnotes[id]={children:noteText(n.attrs?.text).split('\n').map(text=>new Paragraph({children:[new TextRun({text,font:ctx.font,size:20})]}))};return [new FootnoteReferenceRun(id)]}
  if(n.type==='redactionBar')return [new ImageRun({type:'png',data:redactionBarBytes(),
   transformation:{width:REDACTION_BAR_WIDTH,height:REDACTION_BAR_HEIGHT},
   altText:{title:REDACTION_BAR_LABEL,description:REDACTION_BAR_LABEL,name:'SlateForgeRedaction'}})];
  if(n.type==='hardBreak')return [new TextRun({break:1})];
  if(n.type!=='text')return [];
  const marks=n.marks||[],props={text:n.text,...docxRunProperties(marks,ctx)},format=marks.find(m=>m.type==='formatChange');if(format){const before=formatAttrs(format.attrs);const oldLink=before.before.find(m=>m.type==='link')?.attrs?.href,newLink=formattingSnapshot(marks).find(m=>m.type==='link')?.attrs?.href;if(oldLink!==newLink)throw Error('Accept or reject tracked link-target changes before DOCX export, or use HTML.');props.revision={...docxRunProperties(before.before,ctx),id:ctx.referenceCounters.changeIndex++,author:before.author,date:before.date}}
  if(ctx.code&&/[\n\t]/.test(n.text)){delete props.text;props.children=n.text.split(/([\n\t])/).filter(Boolean).map(part=>part==='\n'?new XmlComponent('w:br'):part==='\t'?new XmlComponent('w:tab'):part)}
  const change=marks.find(m=>m.type==='reviewChange');let run=change?new (change.attrs.kind==='delete'?DeletedTextRun:InsertedTextRun)({...props,id:ctx.referenceCounters.changeIndex++,author:reviewAttrs(change.attrs).author,date:reviewAttrs(change.attrs).date}):new TextRun(props),href=marks.find(m=>m.type==='link')?.attrs?.href;
  let result=/^(https?:|mailto:)/i.test(href||'')&&!change?[new ExternalHyperlink({link:href,children:[run]})]:[run];const comments=marks.filter(m=>m.type==='comment').map(m=>ctx.commentRanges.get(reviewAttrs(m.attrs).id)).filter(Boolean);result=[...comments.filter(c=>c.first===n).map(c=>new CommentRangeStart(c.id)),...result,...comments.filter(c=>c.last===n).flatMap(c=>[new CommentRangeEnd(c.id),new TextRun({children:[new CommentReference(c.id)]})])];return result;
})}
function paragraph(node,ctx,options={}){
  let a=node.attrs||{},line=Number(a.paragraphLine||ctx.layout.line);
  let props={bidirectional:paragraphTextDirection(node)==='rtl',widowControl:a.widowControl!==false,keepNext:ctx.mergeHeading===true||node.type==='heading'||a.keepWithNext===true,keepLines:a.keepTogether===true,pageBreakBefore:a.pageBreakBefore===true,children:runs(node.content,{...ctx,heading:node.type==='heading',font:node.type==='heading'?DOCUMENT_STYLES[ctx.layout.theme].headingFont:ctx.font,defaultColor:node.type==='heading'?(ctx.layout.headingColor?.slice(1)||DOCUMENT_STYLES[ctx.layout.theme].color):undefined,defaultSize:node.type==='heading'?(DOCUMENT_STYLES[ctx.layout.theme].sizes[(node.attrs?.level||1)-1]||15):12}),alignment:({left:AlignmentType.LEFT,right:AlignmentType.RIGHT,center:AlignmentType.CENTER,justify:AlignmentType.JUSTIFIED})[a.textAlign]||(paragraphTextDirection(node)==='rtl'?AlignmentType.RIGHT:AlignmentType.LEFT),
    spacing:{after:Math.round(parseFloat(a.paragraphSpacing??'8')*20),line:Math.round(line*240)},indent:{left:Math.min(6,Math.max(0,Number(a.indent||0)))*480},...options};
  if(a.paragraphChange){const change=paragraphChangeAttrs(a.paragraphChange),before=change.before;if(node.type==='heading'&&before.level!==undefined&&before.level!==a.level)throw Error('Accept or reject tracked heading-level changes before DOCX export, or use HTML.');props.revision={bidirectional:paragraphTextDirection({...node,attrs:before})==='rtl',id:ctx.referenceCounters.changeIndex++,author:change.author,date:change.date,alignment:({left:AlignmentType.LEFT,right:AlignmentType.RIGHT,center:AlignmentType.CENTER,justify:AlignmentType.JUSTIFIED})[before.textAlign]||AlignmentType.LEFT,spacing:{after:Math.round(parseFloat(before.paragraphSpacing??'8')*20),line:Math.round(Number(before.paragraphLine||ctx.layout.line)*240)},indent:{left:before.indent*480},keepNext:node.type==='heading'||before.keepWithNext,keepLines:before.keepTogether,pageBreakBefore:before.pageBreakBefore,widowControl:before.widowControl}}
  if(node.type==='heading'){props.heading='Heading'+Math.min(6,Math.max(1,a.level||1));props.children=[new Bookmark({id:'sf-heading-'+(++ctx.headingIndex),children:props.children})]}
  if(node.type==='codeBlock'){props.style='ForgeCode';props.children=runs(node.content,{...ctx,font:'Courier New',heading:false,defaultSize:12,code:true})}
  return a.paragraphBoundaryChange?new NativeBoundaryParagraph(props,a.paragraphBoundaryChange,ctx.referenceCounters):new Paragraph(props);
}
function blocks(nodes,ctx,list={},directSectionContent=false){return (nodes||[]).flatMap(node=>{
  switch(node.type){
    case 'blockRevision':return [new NativeBlockRevision(blocks(node.content,ctx,list),node.attrs,ctx.referenceCounters)];
    case 'paragraph':case 'heading':case 'codeBlock': return [paragraph(node,ctx,list)];
    case 'designCanvas':{const scene=normalizeScene(node.attrs?.scene);if(ctx.nativeDesigns){const width=Math.min(ctx.contentWidth,(ctx.contentHeight-24)*900/scene.height);return [new Paragraph({children:[nativeCanvasRun(scene,width,width*scene.height/900)]})]}const image=ctx.images.get(sceneKey(scene));if(!image)throw Error('The design canvas must be rendered before DOCX export.');const width=Math.min(ctx.contentWidth,(ctx.contentHeight-24)*900/scene.height);return [new Paragraph({children:[new ImageRun({type:'png',data:image.data,transformation:{width,height:width*scene.height/900},altText:{title:scene.title,description:scene.description||scene.title,name:'SlateForgeDesign_'+(++ctx.designIndex)}})]})]}
    case 'tableOfContents':return [new Paragraph({children:[new TextRun({text:String(node.attrs?.title||'Contents').slice(0,80),bold:true,size:30})]}),new TableOfContents('Contents',{hyperlink:true,headingStyleRange:tocStart(node.attrs?.startDepth,node.attrs?.depth)+'-'+tocDepth(node.attrs?.depth),cachedEntries:ctx.headings.filter(h=>h.level>=tocStart(node.attrs?.startDepth,node.attrs?.depth)&&h.level<=tocDepth(node.attrs?.depth)),beginDirty:true})];
    case 'pageBreak':return [new Paragraph({children:[new TextRun({text:'',break:1})],pageBreakBefore:true})];
    case 'horizontalRule':return [new Paragraph({border:{bottom:{style:BorderStyle.SINGLE,size:4,color:'9BAE9C'}},children:[]})];
    case 'columnSection':{const attrs=sectionAttrs(node.attrs);if(attrs.pageNumberStyle!==undefined)throw Error('Word cannot preserve nested page-number styles. Use ODT or editable HTML.');if(attrs.pageStart!==undefined)throw Error('Word cannot preserve nested page-number restarts. Use a top-level section.');if(typeof attrs.pageNumbers==='boolean')throw Error('Word cannot preserve nested section page-number visibility. Use ODT or editable HTML.');if(attrs.size||attrs.margin)throw Error('Word cannot preserve nested section paper or margin overrides. Use ODT or editable HTML.');if(attrs.blankHeader||attrs.blankFooter)throw Error('Word cannot preserve nested sections that clear header or footer text. Use ODT or editable HTML.');return blocks(node.content,ctx)}
    case 'blockquote':return blocks(node.content,ctx).map(p=>p instanceof Paragraph?p:new Paragraph({text:'Quotation'}));
    case 'bulletList':case 'orderedList':{
      let level=Math.min(8,list._level||0),ordered=node.type==='orderedList',reference=ordered?'ordered-'+ctx.nextList++:'forge-bullets';
      if(ordered||!ctx.bulletNumbering){ctx.numbering.push({reference,levels:Array.from({length:9},(_,i)=>({level:i,format:ordered?LevelFormat.DECIMAL:LevelFormat.BULLET,text:ordered?'%'+(i+1)+'.':['•','○','▪'][i%3],start:ordered?node.attrs?.start||1:undefined,alignment:AlignmentType.LEFT,style:{...(!ordered?{run:{font:'Arial'}}:{}),paragraph:{indent:{left:720*(i+1),hanging:360}}}}))});if(!ordered)ctx.bulletNumbering=true}
      return (node.content||[]).flatMap(item=>(item.content||[]).flatMap((child,index)=>{
        if(['bulletList','orderedList'].includes(child.type))return blocks([child],ctx,{_level:level+1});
        return blocks([child],ctx,index===0?{numbering:{reference,level}}:{});
      }));
    }
    case 'table':{
      const design=normalizeTableDesign(node.attrs),palette=TABLE_PALETTES[design.tablePalette],padding=TABLE_PADDING[design.tableDensity]*15;
      const edge={style:BorderStyle.SINGLE,size:4,color:palette.border},none={style:BorderStyle.NONE,size:0,color:palette.border};
      const borders=design.tableStyle==='grid'?{top:edge,bottom:edge,left:edge,right:edge,insideHorizontal:edge,insideVertical:edge}:design.tableStyle==='striped'?{top:edge,bottom:edge,left:none,right:none,insideHorizontal:edge,insideVertical:none}:{top:none,bottom:none,left:none,right:none,insideHorizontal:none,insideVertical:none};
      const columns=Math.max(1,(node.content?.[0]?.content||[]).reduce((sum,cell)=>sum+(cell.attrs?.colspan||1),0));
      // Keep the group heading with its data row so Writer can balance
      // the columns without pushing the parent return onto another page.
      const rows=node.content||[];
      const groupHeadings=ctx.continuousColumns&&(columns===2||columns===3)
        ? rows.map((row,index)=>index<rows.length-1&&
          ((row.content?.length===1&&row.content[0].attrs?.colspan===columns)||
           (columns===3&&row.content?.length===2&&
            ((row.content[0].attrs?.colspan===2&&(row.content[1].attrs?.colspan??1)===1)||
             ((row.content[0].attrs?.colspan??1)===1&&row.content[1].attrs?.colspan===2))))&&
          (ctx.nestedPlan||row.content[0].content?.some(paragraph=>paragraph.attrs?.keepWithNext)))
        : [];
      const horizontal=groupHeadings.some(Boolean);
      const columnWidth=Math.floor(ctx.contentWidth*15/columns);
      const tableOptions=horizontal ? {
        layout:'fixed',columnWidths:Array(columns).fill(columnWidth),
        width:{size:columnWidth*columns,type:WidthType.DXA}
      } : {width:{size:100,type:WidthType.PERCENTAGE}};
      return [new Table({...tableOptions,borders,rows:(node.content||[]).map((row,index)=>new NativeRevisionRow({cantSplit:true,tableHeader:(row.content||[]).every(cell=>cell.type==='tableHeader'),children:(row.content||[]).map(cell=>{
        const header=cell.type==='tableHeader',previousHeader=ctx.headerCell,previousHeaderColor=ctx.headerColor;ctx.headerCell=header;ctx.headerColor=palette.accent;const width=ctx.contentWidth;ctx.contentWidth=Math.max(20,width*(cell.attrs?.colspan||1)/columns-2*TABLE_PADDING[design.tableDensity]);
        const previousMergeHeading=ctx.mergeHeading;
        ctx.mergeHeading=groupHeadings[index]===true;
        const children=blocks(cell.content,ctx);
        ctx.mergeHeading=previousMergeHeading;
        ctx.contentWidth=width;ctx.headerCell=previousHeader;ctx.headerColor=previousHeaderColor;
        let shade=header?palette.tint:design.tableStyle==='striped'&&index%2===1?palette.stripe:undefined;if(design.tableStyle==='minimal')shade=undefined;
        return new TableCell({width:horizontal?{size:columnWidth*(cell.attrs?.colspan||1),type:WidthType.DXA}:undefined,columnSpan:cell.attrs?.colspan||1,rowSpan:cell.attrs?.rowspan||1,children:children.length?children:[new Paragraph('')],margins:{top:padding,bottom:padding,left:padding,right:padding},shading:shade?{fill:shade}:undefined,borders:design.tableStyle==='minimal'?{top:none,left:none,right:none,bottom:header?{style:BorderStyle.SINGLE,size:12,color:palette.accent}:none}:undefined})
      })},row.attrs?.rowChange,ctx.referenceCounters))})];
    }
    case 'image':{
      const match=/^data:image\/(png|jpeg|webp|gif);base64,(.+)$/i.exec(node.attrs?.src||'');
      if(!match)return [new Paragraph({text:'[Image omitted: unsupported source]'})];
      // DOCX supports PNG/JPEG/GIF; WebP needs conversion before export.
      const binary=ctx.images.get(imageExportKey(node.attrs));if(!binary)throw Error('An image could not be decoded for DOCX export.');
      const placement=imagePlacement(node.attrs);if(placement.imagePlacement==='page'){const gap=normalizeImageDesign(node.attrs).imageGap,fit=fitPageImage(placement,imagePageSize({...ctx.layout,orientation:ctx.orientation||ctx.layout.orientation}),binary.width/binary.height);return [new Paragraph({spacing:{before:0,after:0,line:1,lineRule:'exact'},children:[new ImageRun({type:binary.type,data:binary.data,transformation:{width:fit.width*96/25.4,height:fit.height*96/25.4},floating:{horizontalPosition:{relative:HorizontalPositionRelativeFrom.PAGE,offset:Math.round(fit.x*36000)},verticalPosition:{relative:VerticalPositionRelativeFrom.PAGE,offset:Math.round(fit.y*36000)},wrap:{type:placement.imagePageFlow==='overlay'?TextWrappingType.NONE:placement.imagePageFlow==='block'?TextWrappingType.TOP_AND_BOTTOM:TextWrappingType.SQUARE,side:placement.imagePageFlow==='left'?TextWrappingSide.LEFT:placement.imagePageFlow==='right'?TextWrappingSide.RIGHT:TextWrappingSide.BOTH_SIDES,margins:{left:Math.round(gap*9525),right:Math.round(gap*9525),top:Math.round(gap*9525),bottom:Math.round(gap*9525)}},allowOverlap:true,layoutInCell:false,behindDocument:false},altText:{title:node.attrs.alt||'Image',description:node.attrs.alt||'Image',name:'SlateForgePageImage_'+placement.imagePageFlow+'_gap'+gap}})]})]}
      const design=normalizeImageDesign(node.attrs);const width=Math.min(ctx.contentWidth*design.imageWidth/100,(ctx.contentHeight-24)*binary.width/binary.height),height=width*binary.height/binary.width;
      // Word page geometry is in twips (15 per CSS pixel). Quantize both
      // dimensions independently so the aspect ratio does not compound rounding.
      const grid=ctx.continuousPicture&&design.imageWidth<100&&(design.imageAlign==='left'||directSectionContent)&&
        design.imageWrap==='none'&&design.imageShape==='rectangle'&&['png','jpg'].includes(binary.type);
      if(grid&&ctx.nestedPlan&&(width<ctx.contentWidth*design.imageWidth/100||Math.round(height*15)<1))
        throw Error('The inline picture cannot fit at its chosen width in this continuous section.');
      if(grid&&ctx.nestedPlan){
        // Arbitrary margins may round to different millimetres on reimport.
        // Refuse if that would select another twip on the next export.
        const margin=ctx.layout.margin,reopened=nativePageMargin(twips(margin)*25.4/1440);
        const nextWidth=width+2*(margin-reopened)*96/25.4/ctx.continuousPicture*design.imageWidth/100;
        if(reopened===null||Math.round(nextWidth*15)!==Math.round(width*15)||
           Math.round(nextWidth*binary.height/binary.width*15)!==Math.round(height*15))
          throw Error('The inline picture width cannot be preserved with this section margin.');
      }
      const transformation=grid?{width:Math.round(width*15)/15,height:Math.round(height*15)/15}:{width,height};
      return [new Paragraph({alignment:({left:AlignmentType.LEFT,center:AlignmentType.CENTER,right:AlignmentType.RIGHT})[design.imageAlign],children:[new ImageRun({type:binary.type,data:binary.data,transformation,floating:design.imageWrap!=='none'?{horizontalPosition:{relative:HorizontalPositionRelativeFrom.COLUMN,align:design.imageWrap},verticalPosition:{relative:VerticalPositionRelativeFrom.PARAGRAPH,offset:0},wrap:{type:TextWrappingType.SQUARE},margins:{left:design.imageGap*9525,right:design.imageGap*9525,top:57150,bottom:95250},allowOverlap:false,layoutInCell:true}:undefined,altText:{title:node.attrs.alt||'Image',description:node.attrs.alt||'Image',name:'Image'}})]})];
    }
    default:return blocks(node.content,ctx);
  }
})}
export function buildDocx(content,settings,title,images=new Map(),options={}){
 if(hasSequentialColumns(content))throw Error('Sequential column flow currently requires native ODT or HTML. DOCX cannot preserve this mode yet.');
 assertExportableBlockRevisions(content);
  if(!needsReviewTree(content))content=sectionOutputDocument(content);validateSectionRestarts(content,{allowNested:true});
  const layout=normalizeLayout(settings),font=layout.font==='system-ui'?'Arial':layout.font;
  if(layout.hideFirstPageNumber&&
     (layout.footer||layout.pageNumberStyle||content.content?.some(node=>node.type==='columnSection')))
    throw Error('To hide the first page number in DOCX, use one section with decimal page numbers and a number-only footer.');
  const paper=paperDimensions(layout.size);const contentWidth=((layout.orientation==='landscape'?paper[1]:paper[0])-2*layout.margin)*96/25.4;const contentHeight=((layout.orientation==='landscape'?paper[0]:paper[1])-2*layout.margin)*96/25.4;const ctx={font,layout,images,nativeDesigns:options.nativeDesigns===true,contentWidth,contentHeight,numbering:[],nextList:1,referenceCounters:{noteIndex:0,changeIndex:1},comments:[],commentRanges:new Map(),footnotes:{},designIndex:0,headingIndex:0,headings:[]};
  function indexComments(node){const marks=node.type==='commentAnchor'?[{attrs:node.attrs}]:node.type==='text'?(node.marks||[]).filter(m=>m.type==='comment'):[];for(const mark of marks){const a=reviewAttrs(mark.attrs),existing=ctx.commentRanges.get(a.id);if(existing)existing.last=node;else{if(ctx.comments.length>=300)throw Error('DOCX supports up to 300 comments in this export.');const id=ctx.comments.length;ctx.commentRanges.set(a.id,{id,first:node,last:node});ctx.comments.push({id,author:a.author,date:new Date(a.date),resolved:a.resolved,children:a.body.split('\n').map(text=>new Paragraph(text))})}}for(const child of node.content||[])indexComments(child)}indexComments(content);
  function headings(nodes){for(const node of nodes||[]){if(node.type==='heading')ctx.headings.push({title:(node.content||[]).map(n=>n.text||'').join(''),level:node.attrs?.level||1,href:'sf-heading-'+(ctx.headings.length+1)});headings(node.content)}}headings(content.content);
  const sections=[];function section(nodes,attributes={}){const attrs=sectionAttrs({...attributes,orientation:attributes.orientation||layout.orientation,columns:attributes.columns||1});const geometry=sectionGeometry(attrs,layout),[pw,ph]=paperDimensions(geometry.size),priorLayout=ctx.layout;ctx.layout=normalizeLayout({...layout,...geometry,orientation:attrs.orientation});ctx.contentWidth=(((attrs.orientation==='landscape'?ph:pw)-2*geometry.margin)*96/25.4-(attrs.columns-1)*24)/attrs.columns;ctx.contentHeight=((attrs.orientation==='landscape'?pw:ph)-2*geometry.margin)*96/25.4;ctx.continuousColumns=attrs.columns===2&&!attrs.pageBreak;ctx.continuousPicture=sections.length&&attrs.columns>1&&!attrs.pageBreak?attrs.columns:0;ctx.orientation=attrs.orientation;const furniture={...sectionFurniture(attrs,layout),...sectionNumbering(attrs,layout)},children=blocks(nodes,ctx,{},true);ctx.layout=priorLayout;const footerRuns=[new TextRun(furniture.footer)];if(furniture.pageNumbers)footerRuns.push(new TextRun('   '),new TextRun({children:[PageNumber.CURRENT]}));sections.push({properties:{...(layout.hideFirstPageNumber&&furniture.pageNumbers?{titlePage:true}:{}),type:sections.length?(attrs.pageBreak?SectionType.NEXT_PAGE:SectionType.CONTINUOUS):undefined,column:{count:attrs.columns,space:360},page:{pageNumbers:{...(attrs.pageStart!==undefined?{start:attrs.pageStart}:{}),formatType:furniture.pageNumberStyle||'decimal'},size:{width:twips(pw),height:twips(ph),orientation:attrs.orientation==='landscape'?PageOrientation.LANDSCAPE:PageOrientation.PORTRAIT},margin:{...(geometry.margin<=15?{header:twips(geometry.margin/2),footer:twips(geometry.margin/2)}:{}),top:twips(geometry.margin),bottom:twips(geometry.margin),left:twips(geometry.margin),right:twips(geometry.margin)}}},headers:furniture.header||attrs.blankHeader||sections.length?{...(layout.hideFirstPageNumber&&furniture.pageNumbers&&furniture.header.trimEnd()?{first:new Header({children:[new Paragraph(furniture.header)]})}:{}),default:new Header({children:[new Paragraph(furniture.header)]})}:undefined,footers:furniture.footer||attrs.blankFooter||furniture.pageNumbers||sections.length?{...(layout.hideFirstPageNumber&&furniture.pageNumbers?{first:new Footer({children:[new Paragraph('')]})}:{}),default:new Footer({children:[new Paragraph({children:footerRuns,alignment:AlignmentType.RIGHT})]})}:undefined,children:children.length?children:[new Paragraph('')]})}const plan=nestedWordSectionPlan(content,layout);ctx.nestedPlan=Boolean(plan);if(plan){for(const run of plan)section(run.nodes,run.attrs)}else{let buffer=[];for(const node of content.content||[]){if(node.type==='columnSection'){if(buffer.length){section(buffer);buffer=[]}section(node.content,node.attrs)}else buffer.push(node)}if(buffer.length||!sections.length)section(buffer);}
  const [width,height]=paperDimensions(layout.size);
  return new Document({creator:'Slate Forge',title,description:'Created with Slate Forge',
    comments:{children:ctx.comments},footnotes:ctx.footnotes,features:{updateFields:true,trackRevisions:layout.trackChanges},styles:{paragraphStyles:[{id:'ForgeCode',name:'Slate Forge Code',basedOn:'Normal',run:{font:'Courier New'}}],default:{document:{run:{font,size:24,language:{value:layout.language}},paragraph:{spacing:{line:Math.round(Number(layout.line)*240)}}}}},
    numbering:{config:ctx.numbering},sections});
}
export async function exportDocx(content,settings,title,images,options={}){
 if(hasSequentialColumns(content))throw Error('Sequential column flow currently requires native ODT or HTML. DOCX cannot preserve this mode yet.');
 const nested=needsReviewTree(content),projection=nested?wordReviewProjection(content):content,blob=await Packer.toBlob(buildDocx(projection,settings,title,images,options));
 if(!nested&&(options.nativeDesigns||options.editableDesigns===false))return blob;
 let bytes=new Uint8Array(await blob.arrayBuffer());if(!options.nativeDesigns&&options.editableDesigns!==false)bytes=await attachEditableDesigns(bytes,projection,options);
 if(nested)bytes=await attachReviewTree(bytes,reviewHTMLSnapshot(options.reviewHTML,images,options),settings,options);
 return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
