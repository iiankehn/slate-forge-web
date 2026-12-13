import fs from 'node:fs';
import path from 'node:path';
const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
const projectLicense=fs.readFileSync('LICENSE.md','utf8');
let output='SLATE FORGE PROJECT LICENSE\n\n'+projectLicense+
 '\nThe ISC license above applies to project-owned software. Third-party components and assets retain their respective terms.\n'+
 '\nTHIRD-PARTY SOFTWARE NOTICES\n\nThe package inventory below includes installed build, test and optional dependencies as well as browser dependencies. See the bundled component notices for additional disclosures.\n\n';
for(let [dir,info] of Object.entries(lock.packages).sort()){
 if(!dir||!fs.existsSync(dir+'/package.json'))continue;
 const pkg=JSON.parse(fs.readFileSync(dir+'/package.json','utf8'));
 output+=`\n${'='.repeat(72)}\n${pkg.name} ${pkg.version}\nDeclared license: ${pkg.license||info.license||'See included license'}\n`;
 const names=fs.readdirSync(dir).filter(n=>/^(licen[cs]e|copying|notice)([._-]|$)/i.test(n));
 for(let name of names){const file=path.join(dir,name);if(fs.statSync(file).isFile())output+='\n'+name+'\n'+fs.readFileSync(file,'utf8')+'\n'}
}
output+='\n\nCLIPPER LIBRARY AND INCLUDED JSBN\n'+fs.readFileSync('assets/licenses/clipper-lib.txt','utf8');
output+='\n\nLOCAL SEMANTIC COMPARISON MODEL\n'+fs.readFileSync('assets/semantic/all-MiniLM-L6-v2/SOURCE.txt','utf8')+'\n'+fs.readFileSync('assets/semantic/LICENSE.txt','utf8');
output+='\n\nSLATE FORGE WORDMARK — DEJAVU FONT PERMISSION NOTICE\n'+fs.readFileSync('dist/brand/FONT-LICENSE.txt','utf8');
function appendNotice(label,file){
 output+='\n\n'+label+'\n'+fs.readFileSync(file,'utf8');
}
appendNotice('FONTKIT UPSTREAM MIT LICENSE (@pdf-lib/fontkit derives from Fontkit)','assets/licenses/fontkit-upstream.txt');
appendNotice('FONTKIT EMBEDDED COMPONENT NOTICES','assets/licenses/fontkit-embedded.txt');
appendNotice('ONNX RUNTIME WEB AND COMMON — MIT LICENSE','assets/licenses/onnx/LICENSE.txt');
output+='\nONNX Runtime Web source: https://github.com/microsoft/onnxruntime/tree/8d85527a010e294a26b274749f74294b2a32cec5'+
 '\nEigen source pinned by that upstream revision: https://github.com/eigen-mirror/eigen/tree/1d8b82b0740839c0de7f1242a3585e3390ff5f33\n';
appendNotice('MICROSOFT ONNX RUNTIME UPSTREAM THIRD-PARTY NOTICES (includes other platforms; offers in this text are from Microsoft)','assets/licenses/onnx/ThirdPartyNotices.txt');
appendNotice('PDF.JS QUICKJS SANDBOX — MOZILLA WRAPPER','assets/licenses/pdf/pdf.js.quickjs-LICENSE.txt');
appendNotice('PDF.JS QUICKJS SANDBOX — QUICKJS','assets/licenses/pdf/QuickJS-LICENSE.txt');
for(const dir of ['cmaps','fonts','wasm']){
 const folder='dist/vendor/pdf/'+dir;
 for(const name of fs.readdirSync(folder).sort()){
  if(/^LICENSE(?:[._-]|$)/.test(name))appendNotice('PDF.JS '+dir.toUpperCase()+' — '+name,folder+'/'+name);
 }
}
output+='\n\nOCR CORE SOURCE: https://github.com/naptha/tesseract.js-core/tree/v7.0.0'+
 '\nThe OCR engine is based in part on the work of the Independent JPEG Group.'+
 '\nThe packaged OCR language data uses Tesseract.js integerized models derived from tessdata_best under Apache-2.0. The npm language wrappers declare MIT.\n';
for(const name of fs.readdirSync('assets/licenses/ocr').sort()){
 appendNotice('OCR — '+name,'assets/licenses/ocr/'+name);
}
fs.writeFileSync('dist/THIRD-PARTY-NOTICES.txt',output);
