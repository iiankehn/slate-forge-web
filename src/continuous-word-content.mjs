// Keep continuous Word scopes within the representation verified by the
// native/browser/Office controls. Never rewrite or discard source nodes.
export function continuousWordContent(nodes,sectionColumns=2){
 const allowed=new Set(['paragraph','heading','text','hardBreak','bulletList','orderedList','listItem','table','tableRow','tableCell','tableHeader']);
 function tableGrid(table){
  const rows=table.content||[],grid=rows.map(()=>[]);let columns=0,occupied=0,headingWidth=0,partialHeading=false,verticalSpan=false;
  if(!rows.length)return false;
  for(let y=0;y<rows.length;y++){
   if(rows[y].type!=='tableRow')return false;let x=0;
   for(const cell of rows[y].content||[]){
    while(grid[y][x])x++;
    const width=cell.attrs?.colspan??1,height=cell.attrs?.rowspan??1;
    if(!['tableCell','tableHeader'].includes(cell.type)||cell.attrs?.colwidth||!Number.isInteger(width)||!Number.isInteger(height)||width<1||width>100||height<1||height>100||y+height>rows.length)return false;
    verticalSpan ||= height>1;
    if(width>1){
     const [first,second]=rows[y].content;
     const adjacent=cell===first?second:first;
     const partial=(x===0||(x===1&&y===0))&&width===2&&rows[y].content.length===2&&
       (adjacent.attrs?.colspan??1)===1&&(adjacent.attrs?.rowspan??1)===1;
     // Each full-width group heading must be followed by data.
     if(sectionColumns!==2||(headingWidth&&(partial||partialHeading||headingWidth!==width))||width>3||height!==1||
        (!partial&&rows[y].content.length!==1)||!rows[y+1]?.content?.length||
        rows[y+1].content.some(cell=>(cell.attrs?.colspan??1)>1))return false;
     partialHeading ||= partial;
     headingWidth=partial?3:width;
    }
    for(let dy=0;dy<height;dy++)for(let dx=0;dx<width;dx++){if(++occupied>100000||grid[y+dy][x+dx])return false;grid[y+dy][x+dx]=true}
    x+=width;
   }
   columns=Math.max(columns,grid[y].length);
  }
  if(!columns||(headingWidth&&headingWidth!==columns)||(partialHeading&&verticalSpan))return false;
  return grid.every(row=>row.length===columns&&Array.from({length:columns},(_,x)=>row[x]===true).every(Boolean));
 }
 function writing(node,inTable=false,depth=0,parent=''){
  if(node.type==='image'){
    const a=node.attrs||{},width=Number(a.imageWidth??100);
    return depth===0&&!inTable&&/^data:image\/(png|jpeg);base64,/i.test(a.src||'')&&
      (a.imagePlacement??'flow')==='flow'&&(a.imageWrap??'none')==='none'&&
      (a.imageShape??'rectangle')==='rectangle'&&
      (['left','center','right'].includes(a.imageAlign??'left'))&&((a.imageAlign??'left')==='left'||width<100)&&
      Number.isInteger(width)&&width>=15&&width<=100;
  }
  if(node.type==='footnote')return !inTable&&['paragraph','heading'].includes(parent);
  if(node.type==='pageBreak')return depth===0&&!inTable;
  if(!allowed.has(node.type))return false;
  if(['pageBreakBefore','keepTogether','keepWithNext'].some(key=>node.attrs?.[key]===true)&&(depth!==0||!['paragraph','heading'].includes(node.type)))return false;
  if(node.type==='table'&&(inTable||depth!==0||!tableGrid(node)))return false;
  return (node.content||[]).every(child=>writing(child,inTable||node.type==='table',depth+1,node.type));
 }
 return nodes.every(node=>writing(node));
}
