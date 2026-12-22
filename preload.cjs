const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("bb", {
  call: (action, args) => ipcRenderer.invoke("call", action, args),
  listen: (fn) => ipcRenderer.on("state", (_, state) => fn(state)),
});
