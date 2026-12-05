'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('mtgoDesktop',Object.freeze({playerMode:true,version:'0.6.0-alpha.1',repairSession:()=>ipcRenderer.invoke('desktop:reconnect')}));
