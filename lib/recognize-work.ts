// Client-side recognition: all inputs stay in the browser; assets are same-origin.
export async function recognizeWorkFile(file:File,progress:(s:string)=>void):Promise<{text:string;note:string}>{
 const root=window.location.origin+"/recognition";let ocr:any;let pdf:any;let task:any;
 const getOcr=async()=>{
  if(!ocr){progress("Preparando leitura de imagem (português)…");const url=root+"/ocr/tesseract.mjs";const module=await import(/* @vite-ignore */ url);ocr=await module.default.createWorker("por",1,{workerPath:root+"/ocr/worker.min.js",corePath:root+"/ocr/tesseract-core-lstm.wasm.js",langPath:root+"/ocr",workerBlobURL:false,cacheMethod:"none",logger:(m:any)=>{if(m.status==="recognizing text")progress("Reconhecendo texto: "+Math.round(m.progress*100)+"%")}})}
  return ocr
 };
 try{
  if(file.type.startsWith("image/")){const worker=await getOcr();const r=await worker.recognize(file);return {text:r.data.text,note:"Imagem lida. Confira as datas reconhecidas; podem incluir turnos de outras pessoas."}}
  progress("Extraindo texto do PDF…");const url=root+"/pdf/pdf.min.mjs";const lib=await import(/* @vite-ignore */ url);lib.GlobalWorkerOptions.workerSrc=root+"/pdf/pdf.worker.min.mjs";
  task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:root+"/pdf/cmaps/",cMapPacked:true,standardFontDataUrl:root+"/pdf/standard_fonts/",wasmUrl:root+"/pdf/wasm/",isEvalSupported:false});pdf=await task.promise;
  const blocks:string[]=[];let scanned=0,skipped=0;const limit=Math.min(pdf.numPages,20);
  for(let i=1;i<=limit;i++){progress("Lendo página "+i+" de "+limit+"…");const page=await pdf.getPage(i);const content=await page.getTextContent();let text=content.items.map((it:any)=>it.str?(it.str+(it.hasEOL?"\n":" ")):"").join("");
   if(text.trim().length<15){
    if(scanned>=6){skipped++;page.cleanup();continue}
    const original=page.getViewport({scale:1});const scale=Math.min(2,1800/Math.max(original.width,original.height));const viewport=page.getViewport({scale});const canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const context=canvas.getContext("2d");if(!context)throw Error("Não foi possível renderizar a página.");await page.render({canvas,canvasContext:context,viewport}).promise;const worker=await getOcr();const r=await worker.recognize(canvas);text=r.data.text;canvas.width=0;canvas.height=0;scanned++;
   }
   blocks.push(text);page.cleanup();
  }
  return {text:blocks.join("\n"),note:"PDF lido. Confira as datas antes de confirmar."+(pdf.numPages>20||skipped?" Limite: 20 páginas de texto ou 6 digitalizadas por arquivo. Consulte as restantes manualmente.":"")};
 }finally{try{await ocr?.terminate()}catch{};try{await pdf?.destroy()}catch{};if(!pdf)try{await task?.destroy()}catch{}}
}
