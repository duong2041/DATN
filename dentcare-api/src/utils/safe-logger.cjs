 'use strict';
function install(){const original=console.error.bind(console);console.error=(label,...details)=>original(typeof label==='string'?label.slice(0,100):'Application error',...details.map(x=>x instanceof Error?{name:x.name,code:/^[A-Z0-9_]+$/.test(x.code||'')?x.code:undefined}:typeof x==='object'&&x?{name:x.name||'Error',code:/^[A-Z0-9_]+$/.test(x.code||'')?x.code:undefined}:'[details omitted]'));}
module.exports={install};
