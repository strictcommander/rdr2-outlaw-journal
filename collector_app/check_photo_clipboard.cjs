// 用法：node check_photo_clipboard.cjs <electron.exe> <游戏相机 PRDR 文件>
// 在独立的 Windows 窗口站验证真实系统剪贴板和另一个窗口的粘贴结果。
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {randomUUID} = require('node:crypto');
const {setTimeout: delay} = require('node:timers/promises');

async function waitForFile(filename) {
  const deadline=Date.now()+7000;
  while(!fs.existsSync(filename) && Date.now()<deadline) await delay(30);
  assert.ok(fs.existsSync(filename),'独立窗口站未完成验证：'+path.basename(filename));
}

async function nativeTest() {
  const {app,BrowserWindow,ClipboardItem,clipboard,ipcMain,nativeImage} = require('electron');
  const output=process.env.RDR2_QA_RESULT;
  assert.match(process.env.RDR2_QA_STATION || '',/^Service-0x[0-9a-f]+-[0-9a-f]+\$$/i);
  const photo = process.env.RDR2_QA_PHOTO;
  const id = path.basename(photo), save = path.join(path.dirname(photo),'SRDR30000');
  const raw = fs.readFileSync(photo);
  const reference = nativeImage.createFromBuffer(raw.subarray(300,300+raw.readUInt32LE(296)));
  assert.ok(!reference.isEmpty());
  const {width,height} = reference.getSize(), expected = reference.toBitmap();
  assert.equal(expected.length,width*height*4);

  // 调用生产代码从 PRDR 容器取出原图，通过本地 HTTP 原样交给主进程。
  const extraction = spawnSync('python',['-B','-c',
    'import sys; from pathlib import Path; from photos import original; p=Path(sys.argv[1]); sys.stdout.buffer.write(original(p.parent/"SRDR30000",p.name))',
    photo],{cwd:__dirname,maxBuffer:8*1024*1024,windowsHide:true});
  assert.equal(extraction.status,0,extraction.stderr?.toString());
  let requests=0, responseMode='original';
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/index.html') {res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>照片测试</title>');return;}
    requests++;
    if(url.pathname!=='/api/photos/'+id) {res.writeHead(404);res.end();return;}
    if(url.searchParams.get('save')!==save) {res.writeHead(409);res.end();return;}
    res.writeHead(200,{'Content-Type':responseMode==='wrong-type'?'text/plain':'image/jpeg'});
    res.end(responseMode==='damaged'?Buffer.from('damaged'):extraction.stdout);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const origin='http://127.0.0.1:'+server.address().port;
  let win, receiver, writtenPng;
  try {
    // 只替换应用启动入口，预加载桥、IPC、图片解码与系统剪贴板均使用正式实现。
    const quietApp={getPath(){return require('node:os').tmpdir();},setPath(){},setName(){},commandLine:{appendSwitch(){},hasSwitch(){return true;}},on(){},whenReady(){return new Promise(()=>{});}};
    const scope=vm.createContext({process,URL,Buffer,Blob,fetch,require:name=> name==='electron' ?
      {app:quietApp,ipcMain,nativeImage,ClipboardItem,clipboard} : require(name)});
    const main=fs.readFileSync(path.join(__dirname,'electron/main.cjs'),'utf8');
    vm.runInContext(main+'\nglobalThis.bindWindow = (w,o) => {win=w; origin=o;};',scope);
    await app.whenReady();
    win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      preload:path.join(__dirname,'electron/preload.cjs')}});
    scope.bindWindow(win,origin);
    await win.loadURL(origin+'/index.html');
    const nonce=randomUUID(), hwnd=win.getNativeWindowHandle().readBigUInt64LE().toString();
    fs.writeFileSync(path.join(output,'window.tmp'),JSON.stringify({nonce,hwnd}));
    fs.renameSync(path.join(output,'window.tmp'),path.join(output,'window.json'));
    const authorization=path.join(output,'authorized');
    await waitForFile(authorization);
    assert.equal(fs.readFileSync(authorization,'ascii'),nonce,'独立窗口站未验证');
    const invoke=(photoId,slot=save)=>win.webContents.executeJavaScript(
      'window.rdr2Desktop.copyPhoto('+JSON.stringify(photoId)+','+JSON.stringify(slot)+')');
    assert.deepEqual((await clipboard.read()).flatMap(item=>item.types),[],'非交互剪贴板已有内容');
    await invoke(id);
    const [item]=await clipboard.read();
    assert.ok(item.types.includes('image/png'));
    const saved=Buffer.from(await (await item.getType('image/png')).arrayBuffer());
    writtenPng=saved;
    assert.ok(nativeImage.createFromBuffer(saved).toBitmap().equals(expected),'原生剪贴板中的像素与游戏原图不同');
    fs.closeSync(fs.openSync(path.join(output,'copied'),'wx'));
    await waitForFile(path.join(output,'bitmap'));
    // 第二个窗口直接执行系统粘贴命令，通过真实 paste 事件拿到图像。
    receiver=new BrowserWindow({show:true,webPreferences:{sandbox:true,contextIsolation:true}});
    await receiver.loadURL(origin+'/index.html');
    await receiver.webContents.executeJavaScript(`
      document.body.contentEditable='true'; document.body.focus();
      window.pasted=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('接收窗口未能粘贴图像')),5000);
        document.addEventListener('paste',async e=>{
          try {
            e.preventDefault();
            const file=e.clipboardData.files[0];
            if (!file || file.type!=='image/png') throw Error('粘贴未提供 PNG 图像');
            resolve(new Uint8Array(await file.arrayBuffer()));
          } catch (error) {reject(error);} finally {clearTimeout(timer);}
        },{once:true});
      }); true;`);
    receiver.webContents.paste();
    const pasted=nativeImage.createFromBuffer(Buffer.from(await receiver.webContents.executeJavaScript('window.pasted')));
    assert.deepEqual(pasted.getSize(),{width,height});
    assert.ok(pasted.toBitmap().equals(expected),'实际粘贴结果与游戏原图像素不同');
    const beforeInvalid=requests;
    await assert.rejects(invoke('../'+id),/照片请求无效/);
    assert.equal(requests,beforeInvalid);
    await assert.rejects(invoke('PRDR0000000'),/无法读取这张照片/);
    await assert.rejects(invoke(id,save+'-changed'),/无法读取这张照片/);
    responseMode='wrong-type';
    await assert.rejects(invoke(id),/无法读取这张照片/);
    responseMode='damaged';
    await assert.rejects(invoke(id),/无法打开照片原图/);
    const [after]=await clipboard.read();
    const unchanged=Buffer.from(await (await after.getType('image/png')).arrayBuffer());
    assert.ok(unchanged.equals(saved),'无效照片请求改动了剪贴板');
    await clipboard.clear();
    writtenPng=undefined;
    return '9 项通过，0 项失败。Electron '+process.versions.electron+'，原生粘贴 '+width+' × '+height+'，'+expected.length+' 字节像素一致。';
  } finally {
    if (writtenPng) {
      // 中途断言失败时，只撤回仍然完全相同的测试图片。
      const current=(await clipboard.read()).find(item=>item.types.includes('image/png'));
      if (current && Buffer.from(await (await current.getType('image/png')).arrayBuffer()).equals(writtenPng))
        await clipboard.clear();
    }
    receiver?.destroy();
    win?.destroy();
    server.closeAllConnections();
    await new Promise(ok=>server.close(ok));
  }
}

if (require.main === module || (process.versions.electron && process.env.RDR2_QA_PHOTO)) {
  if (process.versions.electron) {
    const {app}=require('electron');
    const finish=(ok,detail)=>{
      fs.writeFileSync(path.join(process.env.RDR2_QA_RESULT,'result.json'),JSON.stringify(ok?{ok,message:detail}:{ok,error:detail}));
      app.exit(ok?0:1);
    };
    nativeTest().then(message=>finish(true,message)).catch(error=>finish(false,error.stack));
  } else {
    const [electron,photo]=process.argv.slice(2);
    if (!electron || !photo) throw Error('请提供 Electron 程序和一张真实游戏相机照片的完整路径');
    const directory=fs.mkdtempSync(path.join(os.tmpdir(),'rdr2-photo-clipboard-'));
    assert.equal(process.platform,'win32','此测试需要 Windows 独立窗口站');
    const result=spawnSync('python',['-B',path.join(__dirname,'check_photo_station.py'),path.resolve(electron),
      __filename,path.resolve(photo),directory],{windowsHide:true,stdio:'inherit',timeout:65000});
    if(result.error) throw result.error;
    process.exitCode=result.status ?? 1;
  }
}
