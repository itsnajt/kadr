import { build, transform } from 'esbuild'; import fs from 'fs'; import zlib from 'zlib';
const target = 'chrome53';
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target, write: false, charset: 'utf8', legalComments: 'none' });
const css = (await transform(fs.readFileSync('src/app.css', 'utf8'), { loader: 'css', minify: true, target, charset: 'utf8' })).code;
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css.trim()).replace('/*JS*/', () => js.trim());
fs.writeFileSync('index.html', html); 
fs.copyFileSync('src/pilot.html', 'pilot.html');
console.log('index.html', html.length, 'gzip', zlib.gzipSync(html).length);
