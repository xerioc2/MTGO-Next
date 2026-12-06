export interface RasterInfo { width:number; height:number; type:'image/png'|'image/jpeg'|'image/webp'; }

/** Check signatures and dimensions before asking the browser to allocate decoded pixels. */
export function inspectRaster(bytes:Uint8Array,maxBytes=12*1024*1024):RasterInfo {
  if(bytes.length<24||bytes.length>maxBytes)throw Error('Choose a PNG, JPG or WebP image smaller than '+Math.round(maxBytes/1024/1024)+' MB.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const word=(offset:number,length:number)=>String.fromCharCode(...bytes.subarray(offset,offset+length));
  let width=0,height=0,type:RasterInfo['type'];
  if(bytes[0]===137&&word(1,3)==='PNG'&&view.getUint32(4)===0x0d0a1a0a&&word(12,4)==='IHDR'){
    type='image/png';width=view.getUint32(16);height=view.getUint32(20);
    for(let offset=8;offset+12<=bytes.length;){const length=view.getUint32(offset),kind=word(offset+4,4);if(length>bytes.length-offset-12)throw Error('The PNG data is incomplete.');if(kind==='acTL')throw Error('Use a still image; animated backgrounds are not supported.');if(kind==='IDAT')break;offset+=length+12;}
  }else if(bytes[0]===255&&bytes[1]===216){
    type='image/jpeg';let offset=2;
    while(offset+4<=bytes.length){if(bytes[offset++]!==255)throw Error('Invalid JPEG data.');while(bytes[offset]===255)offset++;const marker=bytes[offset++];if(marker===217||marker===218)break;if(marker===1||(marker>=208&&marker<=215))continue;
      if(offset+2>bytes.length)break;const length=view.getUint16(offset);if(length<2||offset+length>bytes.length)throw Error('The JPEG data is incomplete.');
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(length<7)throw Error('Invalid JPEG dimensions.');height=view.getUint16(offset+3);width=view.getUint16(offset+5);break;}offset+=length;
    }
  }else if(word(0,4)==='RIFF'&&word(8,4)==='WEBP'){
    type='image/webp';const kind=word(12,4);if(kind==='VP8X'&&bytes.length>=30){if(bytes[20]&2)throw Error('Use a still image; animated backgrounds are not supported.');width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);}
    else if(kind==='VP8 '&&bytes.length>=30&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42){width=view.getUint16(26,true)&16383;height=view.getUint16(28,true)&16383;}
    else if(kind==='VP8L'&&bytes.length>=25&&bytes[20]===47){width=1+bytes[21]+((bytes[22]&63)<<8);height=1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&15)<<10);}
  }else throw Error('Only decoded PNG, JPG and WebP files are accepted. SVG and executable formats are not supported.');
  if(!width||!height||width>8192||height>8192||width*height>20_000_000)throw Error('Images must be at most 8192 pixels per side and 20 million pixels.');
  return {width,height,type:type!};
}

export async function validateRaster(file:Blob,maxBytes?:number):Promise<RasterInfo>{
  if(file.size>(maxBytes??12*1024*1024))throw Error('The image exceeds the local file-size limit.');
  const info=inspectRaster(new Uint8Array(await file.arrayBuffer()),maxBytes);
  const bitmap=await createImageBitmap(file).catch(()=>{throw Error('The browser could not decode this image.');});
  try{if(!bitmap.width||!bitmap.height||bitmap.width>8192||bitmap.height>8192||bitmap.width*bitmap.height>20_000_000)throw Error('Decoded image exceeds the pixel limit.');}finally{bitmap.close();}
  return info;
}
