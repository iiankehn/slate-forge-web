import {TEMPLATES} from './document-styles.mjs';

function element(document,tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text)node.textContent=text;
 return node;
}

// Read a bounded opening excerpt. Never render document markup, deleted text or embedded resources.
function excerpt(content){
 const snippets=[];
 let visited=0;
 function read(node){
  if(!node||visited++>80||snippets.length>=3)return;
  if(['tableOfContents','footnote','designCanvas','image'].includes(node.type)||
     node.type==='blockRevision'&&node.attrs?.kind==='delete'||
     node.attrs?.rowChange?.kind==='delete'||
     node.marks?.some(mark=>mark.type==='reviewChange'&&mark.attrs?.kind==='delete'))return;
  if(node.type==='text'&&node.text?.trim())snippets.push(node.text.trim().slice(0,95));
  for(const child of node.content||[]){
   if(visited>80||snippets.length>=3)break;
   read(child);
  }
 }
 read(content);
 return snippets;
}

function preview(document,lines){
 const thumbnail=element(document,'span','starter-thumbnail');
 thumbnail.setAttribute('aria-hidden','true');
 const paper=element(document,'span','starter-paper');
 for(const line of lines)paper.append(element(document,'span','',line));
 thumbnail.append(paper);
 return thumbnail;
}

export function savedTemplatePreview(document,template){
 return preview(document,excerpt(template.content));
}

export function renderStarterCards(container,onCreate){
 const document=container.ownerDocument;
 for(const template of TEMPLATES){
  if(template.id==='blank')continue;
  // These are the app's built-in source templates.
  const source=document.createElement('template');
  source.innerHTML=template.content;
  const lines=[...source.content.querySelectorAll('h1,h2,p')].slice(0,7)
   .map(node=>node.textContent).filter(text=>text.trim()).slice(0,4);
  const card=element(document,'button','home-template-card');
  card.type='button';
  card.dataset.starter=template.id;
  card.append(preview(document,lines),element(document,'strong','',template.name),element(document,'small','',template.description));
  card.onclick=()=>onCreate(template.id);
  container.append(card);
 }
}

export function renderRecentCards(container,documents,activeId,onOpen,onImport){
 const document=container.ownerDocument;
 const recent=[...documents].sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,4);
 if(recent.length===1&&recent[0].title==='Untitled document'&&!excerpt(recent[0].content).length&&
    recent[0].content?.content?.length===1&&recent[0].content.content[0].type==='paragraph')recent.pop();
 if(!recent.length){
  const empty=element(document,'div','home-empty');
  empty.append(element(document,'p','','Your recent work will appear here after you start writing or open a file.'));
  const open=element(document,'button','','Open a file');
  open.type='button';
  open.onclick=onImport;
  empty.append(open);
  container.append(empty);
  return;
 }
 for(const doc of recent){
  const lines=excerpt(doc.content);
  const card=element(document,'button','home-document');
  card.type='button';
  card.dataset.documentId=doc.id;
  const title=doc.title||'Untitled document';
  const active=doc.id===activeId;
  if(active)card.setAttribute('aria-current','true');
  const date=doc.updated?new Date(doc.updated).toLocaleDateString([],{dateStyle:'medium'}):'';
  const detail=[active?'Current document':'',date].filter(Boolean).join(' · ');
  card.setAttribute('aria-label',[title,detail].filter(Boolean).join(', '));
  card.append(element(document,'strong','',title));
  if(lines.length)card.append(element(document,'span','recent-excerpt',lines.join(' ')));
  if(detail)card.append(element(document,'small','',detail));
  card.onclick=()=>onOpen(doc.id);
  container.append(card);
 }
}
