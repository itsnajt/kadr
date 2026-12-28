import { packager } from '@electron/packager';import fs from 'fs';
const [o]=await packager({dir:'app',out:'out',platform:'win32',arch:'x64',asar:true,overwrite:true,icon:'icon.ico',prune:false,win32metadata:{FileDescription:'YouTube TV (nieoficjalne okno)',ProductName:'YouTube TV'},electronVersion:JSON.parse(fs.readFileSync('node_modules/electron/package.json')).version});
fs.copyFileSync('app/CZYTAJ.txt',o+'/CZYTAJ.txt');fs.copyFileSync('app/LICENSE',o+'/LICENSE-GPL-3.0.txt');fs.renameSync(o+'/LICENSE',o+'/LICENSE-electron.txt');console.log(o);
