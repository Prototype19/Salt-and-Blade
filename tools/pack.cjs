'use strict';
// Build a portable HTML file without a package manager or a web server.
const fs=require('node:fs');
const path=require('node:path');
const base=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');

const game=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,name)=>{
    const source=read(name);
    new Function(source);
    if(/<\/script/i.test(source))throw Error('Inline HTML boundary in '+name);
    return '<script>\n'+source+'\n</script>';
  });
if(/<script src=|<link rel="stylesheet"/i.test(game))throw Error('Unbundled files');
const dir=path.join(base,'dist');
fs.mkdirSync(dir,{recursive:true});
const file=path.join(dir,'Salt and Blade.html');
fs.writeFileSync(file,game,'utf8');
console.log('Wrote '+file);
