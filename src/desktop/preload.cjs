'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('mtgoDesktop',Object.freeze({playerMode:true,version:'0.10.0-alpha.1',repairSession:()=>ipcRenderer.invoke('desktop:reconnect'),toggleFullscreen:()=>ipcRenderer.invoke('desktop:fullscreen'),openMultiplayerWindow:()=>ipcRenderer.invoke('desktop:multiplayer-window'),copyPrivateCode:value=>ipcRenderer.invoke('desktop:copy-private-code',value)}));
