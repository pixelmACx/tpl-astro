(function(){
  function norm(p){p=decodeURI(p||'/').toLowerCase().replace(/\/+$/,'');return p||'/';}
  function path(it){var a=it.querySelector('a[href]');return a?norm(new URL(a.getAttribute('href'),location.href).pathname):null;}
  function live(p){
    var k='nsn:'+p;try{var c=sessionStorage.getItem(k);if(c)return Promise.resolve(c==='1');}catch(e){}
    return fetch(p,{method:'HEAD',credentials:'same-origin'}).then(function(r){return r.status!==404;}).catch(function(){return true;})
      .then(function(ok){try{sessionStorage.setItem(k,ok?'1':'0');}catch(e){}return ok;});
  }
  document.querySelectorAll('[data-next-nav]').forEach(function(list){
    var items=[].slice.call(list.querySelectorAll('.w-dyn-item'));
    if(!items.length)return;
    var cur=norm(location.pathname), idx=-1;
    items.forEach(function(it,i){if(idx<0&&path(it)===cur)idx=i;});
    var n=1;
    (function next(){
      if(n>=items.length){list.classList.add('nsn-ready');return;}
      var it=items[(idx+n)%items.length], p=path(it); n++;
      if(!p||p===cur)return next();
      live(p).then(function(ok){if(ok){it.classList.add('is-next');list.classList.add('nsn-ready');}else next();});
    })();
  });
})();
