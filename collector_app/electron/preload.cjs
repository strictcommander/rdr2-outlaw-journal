"use strict";
const {contextBridge, ipcRenderer} = require("electron");

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld("rdr2Desktop", {
    selectSave: () => ipcRenderer.invoke("rdr2:select-save"),
    copyPhoto: (id, save) => ipcRenderer.invoke("rdr2:copy-photo", id, save)
  });

  // 页面无法调用打开外部程序的接口。只有实际点击来源链接才交给主进程。
  const handleLink = event => {
    if (!event.isTrusted || (event.button !== 0 && event.button !== 1)) return;
    const link = event.composedPath().find(node => node.tagName === "A" && node.href);
    if (!link || link.origin === location.origin) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ipcRenderer.send("rdr2:open-reference", link.href);
  };
  function watchLinks(doc) {
    doc.addEventListener("click", handleLink, true);
    doc.addEventListener("auxclick", handleLink, true);
  }
  watchLinks(document);
  document.addEventListener("load", event => {
    const child = event.target;
    if (child.tagName === "IFRAME" && child.contentDocument) watchLinks(child.contentDocument);
  }, true);
}
