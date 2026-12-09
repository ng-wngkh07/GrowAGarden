"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cloudGardenDesktop", {
  isDesktop: true,
  platform: process.platform,
  openEvidenceFolder: () => ipcRenderer.invoke("cloud-garden:open-evidence-folder"),
  openExternal: (url) => ipcRenderer.invoke("cloud-garden:open-external", url),
});
