// Independent raw XML control, authored in Actions before model nesting.
import fs from 'node:fs';import {JSDOM} from 'jsdom';import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Expected source and output file.');
const Parser=new JSDOM('').window.DOMParser,files=unzipSync(new Uint8Array(fs.readFileSync(input))),styles=new Parser().parseFromString(strFromU8(files['styles.xml']),'application/xml'),S='urn:oasis:names:tc:opendocument:xmlns:style:1.0',master=[...styles.getElementsByTagNameNS(S,'master-page')].find(n=>n.getAttributeNS(S,'name')==='ForgeMaster1');if(!master)throw Error('Missing landscape master.');
for(const kind of ['header','footer']){const nodes=[...master.getElementsByTagNameNS(S,kind)];if(nodes.length!==1)throw Error('Expected one middle-page '+kind+'.');nodes[0].remove();}
files['styles.xml']=strToU8(styles.documentElement.outerHTML);const {mimetype,...members}=files;fs.writeFileSync(output,zipSync({mimetype:[mimetype,{level:0}],...members}));console.log('Prepared common → empty/unnumbered → common native master control.');
