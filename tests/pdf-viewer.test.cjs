const {measurement} = require('./adapter-sources.cjs');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const load=path=>readFileSync(path,'utf-8');

function setup(name, search='', failure='') {
  const html=load('pdf_embed/'+name+'.html');
  for(const script of [measurement,'/js/pdf-measurement.js','/js/lab-shell.js','/pdf_embed/viewer.js']) {
    assert.equal(html.split('src="'+script+'"').length-1, 1, script);
  }
  const nodes={};
  function mock() {
    const handlers={};
    return {
      addEventListener(type,fn) { (handlers[type] ||= []).push(fn); },
      dispatchEvent(event) { for(const fn of handlers[event.type]||[])fn(event); },
      click() {this.dispatchEvent({type:'click'});},
      submit() {this.dispatchEvent({type:'submit',preventDefault(){}});},
      focus() {this.focused=true;},
      append(text) {this.childNodes.push(text)},
      dataset:{},childNodes:[],hidden:false,disabled:false
    };
  }
  for(const match of html.matchAll(/<[^<>]+?\sid="([^"]+)"[^<>]*>/g)){
    const el=nodes[match[1]]=mock();
    el.defaultValue=el.value=match[0].match(/value="(.*?)"/)?.[1]||'';
    el.checked=match[0].includes(' checked');
    el.hidden=match[0].includes(' hidden');
  }
  if(nodes['embed-mode']){
    nodes['embed-mode'].value='SIZED_CONTAINER';
    nodes['view-mode'].value='FIT_WIDTH';
  }
  const doc={...mock(),getElementById:id=>nodes[id],documentElement:{lang:'en'}};
  const calls=[];
  class View {
    constructor(args){ this.args=args; }
    registerCallback(type,fn,options) { assert.equal(this.callback,undefined); this.callback=fn; }
    previewFile(data,config) {
      calls.push({args:this.args, data,config,cb:this.callback});
      if(failure==='preview') throw Error('private');
      return Promise.resolve();
    }
  }
  View.Enum={CallbackType:{EVENT_LISTENER:1}};
  let loads=0;
  const w={
    document:doc,
    location:{search},
    LabUI:{text:(en,ja)=>doc.documentElement.lang==='ja'?ja:en},
    URL,URLSearchParams,AdobeDC:{View},
    adobeDataLayer:[],
    tsMeasurement:{track:(event,data)=>{
      w.adobeDataLayer.push({event,data:Object.fromEntries(Object.entries(data).map(([k,v])=>['ts.'+k,v]))});
      doc.dispatchEvent({type:'ts:measurement-status'});
    }}
  };
  w.window=w;
  const context=vm.createContext(w);
  vm.runInContext(load('js/pdf-measurement.js'),context);
  const loader=w.tsPDF.load;
  w.tsPDF.load=function(){loads++; if(failure==='sdk')return Promise.reject(Error('failed')); return loader()};
  vm.runInContext(load('pdf_embed/viewer.js'),context);
  assert.equal(loads,0);
  return {nodes,calls,doc,w,get loads(){return loads;}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  for(const name of ['index','1']) {
    const f=setup(name,'?client_id=private&pdf=https://example.org/private%20doc.pdf?token=private');
    const el=f.nodes;
    assert.equal(el['adobe-dc-view'].hidden,true);
    el['open-pdf'].click();
    el['open-pdf'].click();
    assert.equal(el['open-pdf'].disabled,true);
    await tick();
    assert.equal(f.loads,1);
    assert.equal(f.calls.length,1);
    assert.equal(el['open-pdf'].disabled,false);
    const {args,config,data,cb}=f.calls[0];
    assert.equal(args.clientId,'fec3f02aaf1c480e9efae98d74f8540c');
    assert.equal(args.sendAutoPDFAnalytics,false);
    assert.equal(config.defaultViewMode,'FIT_PAGE');
    assert.equal(config.embedMode,'SIZED_CONTAINER');
    assert.equal(config.showPrintPDF,true);
    assert.equal(config.showDownloadPDF,true);
    assert.equal(data.content.location.url,'https://acrobatservices.adobe.com/view-sdk-demo/PDFs/Bodea%20Brochure.pdf');
    assert.equal(data.metaData.fileName,'Bodea-Brochure.pdf');
    assert.equal(el['adobe-dc-view'].hidden,false);
    assert.equal(el['pdf-status'].textContent,'PDF opened.');
    f.doc.documentElement.lang='ja';
    f.doc.dispatchEvent({type:'lab:language'});
    assert.equal(el['pdf-status'].textContent,'PDFを開きました。');
    cb({type:'PAGE_VIEW',data:{pageNumber:2,foo:'private'}});
    assert.equal(f.w.adobeDataLayer[0].data['ts.document_id'],'bodea-brochure');
    if (name==='index'){
      assert.equal(el['client-id'].value,'private');
      assert.equal(el['pdf-url'].value,'https://example.org/private doc.pdf?token=private');
      assert.equal(el.options.open,false);
      for(const mode of ['SIZED_CONTAINER','FULL_WINDOW','IN_LINE','LIGHT_BOX']) {
        el['embed-mode'].value=mode;
        el['pdf-form'].submit();
        await tick();
        const custom=f.calls.at(-1);
        assert.equal(custom.config.embedMode,mode);
        assert.equal(custom.config.defaultViewMode,'FIT_WIDTH');
        assert.equal(custom.config.showLeftHandPanel,true);
        assert.equal(custom.config.dockPageControls,true);
        assert.equal(custom.config.showPrintPDF,false);
        assert.equal(custom.config.showDownloadPDF,false);
        assert.equal(custom.args.clientId,'private');
        assert.equal(custom.data.metaData.fileName,'private doc.pdf');
        assert.equal(el['adobe-dc-view'].hidden,mode==='LIGHT_BOX');
        custom.cb({type:'ZOOM_LEVEL'});
        assert.equal(f.w.adobeDataLayer.at(-1).data['ts.document_id'],'playground-document');
      }
      assert(!el.log.childNodes.join('').includes('private'));
      assert.equal(el.log.childNodes.filter(l=>l.includes('PAGE_VIEW · p. 2')).length,1);
      assert.equal(el.log.childNodes.filter(l=>l.includes('ZOOM_LEVEL')).length,4);
      el['sample-urls'].click();
      assert.equal(el['pdf-url'].value,data.content.location.url);
      el['pdf-url'].value='javascript:alert()';
      el['pdf-form'].submit();
      assert.equal(el['pdf-url'].focused,true);
      assert.equal(f.loads,5);
      el['client-id'].value='  ';
      el['pdf-form'].submit();
      assert.equal(el['client-id'].focused,true);
      assert.equal(f.loads,5);
    }
    for(const failure of ['sdk','preview']) {
      const app=setup(name,'',failure);
      app.nodes['open-pdf'].click();
      await tick();
      assert.equal(app.nodes['open-pdf'].disabled,false);
      assert.equal(app.nodes['adobe-dc-view'].hidden,true);
      assert(app.nodes['pdf-status'].textContent.startsWith(failure==='sdk'?'Adobe viewer unavailable':'Could not open the PDF'));
    }
    console.log('PASS PDF viewer · pdf_embed/'+name+'.html');
  }
})().catch(e=>{console.error(e);process.exit(1)});
