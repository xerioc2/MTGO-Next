import {artworkKey} from './local-media';
export interface LocalArtworkItem {file:File;printingId:string;face:number;artist:string;source:string;}
export function prepareLocalArtwork(text:string,files:readonly File[]):LocalArtworkItem[]{
 if(new TextEncoder().encode(text).length>262144)throw Error('The local artwork manifest must be at most 256 KB.');
 const manifest=JSON.parse(text) as {version?:number;images?:unknown[]};
 if(!manifest||manifest.version!==1||!Array.isArray(manifest.images)||!manifest.images.length||manifest.images.length>100||Object.keys(manifest).some(k=>!['version','images'].includes(k)))throw Error('Use a version 1 local manifest with 1–100 images.');
 const selected=new Map<string,File>();for(const file of files){const key=file.name.toLowerCase();if(selected.has(key))throw Error('Selected files have duplicate names. Select an unambiguous local image set.');selected.set(key,file);}
 const keys=new Set<string>();let total=0;
 return manifest.images.map(value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Each manifest image needs an exact printing, face and local filename.');
  const image=value as Record<string,unknown>;
  if(Object.keys(image).some(k=>!['file','printingId','face','artist','source'].includes(k))||typeof image.file!=='string'||image.file.length>160||!/^[^/\\:\u0000-\u001f]+\.(png|jpe?g|webp)$/i.test(image.file)||typeof image.printingId!=='string'||!Number.isInteger(image.face)||typeof image.artist!=='string'||image.artist.length>200||typeof image.source!=='string'||!image.source.trim()||image.source.length>240)throw Error('Use local raster filenames, exact printing/face identities and bounded credit/permission notes.');
  const key=artworkKey(image.printingId,image.face as number);if(keys.has(key))throw Error('The manifest repeats an exact printing face.');keys.add(key);
  const file=selected.get(image.file.toLowerCase());if(!file)throw Error('Missing local file: '+image.file);if(!file.size||file.size>8*1024*1024)throw Error('Each card image must be nonempty and at most 8 MB.');total+=file.size;if(total>64*1024*1024)throw Error('A local artwork batch is limited to 64 MB.');
  return {file,printingId:image.printingId,face:image.face as number,artist:image.artist.trim(),source:image.source.trim()};
 });
}
