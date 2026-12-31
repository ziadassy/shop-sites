
var CART='khyat-cart-v1';
function readCart(){try{return JSON.parse(localStorage.getItem(CART)||'[]');}catch(e){return [];}}
function writeCart(c){localStorage.setItem(CART,JSON.stringify(c));paintCount();}
function paintCount(){var n=readCart().reduce(function(s,i){return s+i.q;},0);
  document.querySelectorAll('[data-cart-count]').forEach(function(el){el.textContent=n;el.hidden=n===0;});}
function money(v){return v.toLocaleString('en-US')+' ج.م';}
function toast(t){var el=document.querySelector('.toast');if(!el)return;el.textContent=t;el.setAttribute('data-show','true');clearTimeout(window.__t);window.__t=setTimeout(function(){el.setAttribute('data-show','false');},2200);}
document.addEventListener('DOMContentLoaded',function(){
  paintCount();
  /* theme */
  var tb=document.getElementById('theme');
  if(tb){
    function cur(){return document.documentElement.getAttribute('data-theme')==='dark';}
    function paint(){tb.setAttribute('aria-pressed',cur()?'true':'false');tb.setAttribute('aria-label',cur()?'الوضع النهاري':'الوضع الليلي');}
    paint();
    tb.addEventListener('click',function(){
      var next=cur()?'light':'dark';
      document.documentElement.setAttribute('data-theme',next);
      try{localStorage.setItem('khyat-theme',next);}catch(e){}
      paint();
    });
  }
  var nav=document.getElementById('nav'),b=document.getElementById('burger');
  if(b&&nav){b.addEventListener('click',function(){var o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',o?'false':'true');nav.setAttribute('data-open',o?'false':'true');});}
  /* filter */
  var chips=document.querySelectorAll('.chips button[data-cat]');
  if(chips.length){chips.forEach(function(c){c.addEventListener('click',function(){
    chips.forEach(function(x){x.setAttribute('aria-pressed','false');});c.setAttribute('aria-pressed','true');
    var cat=c.getAttribute('data-cat');
    document.querySelectorAll('[data-pcat]').forEach(function(card){card.hidden=!(cat==='all'||card.getAttribute('data-pcat')===cat);});
    var u=new URL(window.location);u.searchParams.set('cat',cat);history.replaceState(null,'',u);
  });});
  var initial=new URL(window.location).searchParams.get('cat');
  if(initial){var t=document.querySelector('.chips button[data-cat="'+initial+'"]');if(t)t.click();}
  }
  /* product page */
  var pdp=document.getElementById('pdp');
  if(pdp){
    var sel={size:null,color:null,q:1};
    pdp.querySelectorAll('.sizes button').forEach(function(b){b.addEventListener('click',function(){
      pdp.querySelectorAll('.sizes button').forEach(function(x){x.setAttribute('aria-pressed','false');});
      b.setAttribute('aria-pressed','true');sel.size=b.textContent.trim();});});
    var qs=pdp.querySelector('.qty');
    if(qs){qs.querySelector('.minus').addEventListener('click',function(){sel.q=Math.max(1,sel.q-1);qs.querySelector('.v').textContent=sel.q;});
      qs.querySelector('.plus').addEventListener('click',function(){sel.q=Math.min(20,sel.q+1);qs.querySelector('.v').textContent=sel.q;});}
    function doAdd(){
      var d=JSON.parse(pdp.getAttribute('data-product'));
      if(d.sizes.length>1&&!sel.size){toast('اختار المقاس الأول');return;}
      var cart=readCart();var key=d.id+'|'+(sel.size||d.sizes[0]);
      var hit=cart.find(function(i){return i.key===key;});
      if(hit){hit.q+=sel.q;}else{cart.push({key:key,id:d.id,name:d.name,price:d.price,img:d.img,size:sel.size||d.sizes[0],q:sel.q});}
      writeCart(cart);toast('اتضاف للسلة');
    }
    ['add','add2'].forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener('click',doAdd);});
  }
  /* cart page */
  var cw=document.getElementById('cartwrap');
  if(cw){
    function render(){
      var cart=readCart();
      if(!cart.length){cw.innerHTML='<div class="empty"><p>السلة فاضية.</p><p style="margin-top:12px"><a class="btn btn-primary" href="shop.html">ابدأ التسوق</a></p></div>';
        var s=document.getElementById('cartsum'); if(s)s.innerHTML='';return;}
      var rows='',sub=0;
      cart.forEach(function(i,n){
        sub+=i.price*i.q;
        rows+='<div class="citem"><img src="/shop-sites/img/'+i.img+'.jpg" alt=""><div><h3>'+i.name+'</h3>'+
          '<div class="m">المقاس: '+i.size+' · الكمية: '+i.q+'</div>'+
          '<div class="qty" style="margin-top:6px;transform:scale(.9);transform-origin:right"><button type="button" data-dec="'+n+'" aria-label="أقل">−</button><span>'+i.q+'</span><button type="button" data-inc="'+n+'" aria-label="أكتر">+</button></div>'+
          '<button class="rm" type="button" data-rm="'+n+'">شيل</button></div>'+
          '<b>'+money(i.price*i.q)+'</b></div>';
      });
      cw.innerHTML=rows;
      var ship=sub>=1500?0:60;
      var s=document.getElementById('cartsum');
      if(s)s.innerHTML='<div class="summary"><dl><dt>المجموع</dt><dd>'+money(sub)+'</dd></dl><dl><dt>الشحن</dt><dd>'+(ship?money(ship):'مجاني')+'</dd></dl><div class="total"><span>الإجمالي</span><span>'+money(sub+ship)+'</span></div><p style="margin-top:14px"><a class="btn btn-primary" style="width:100%" href="checkout.html">إتمام الطلب</a></p><p class="muted" style="font-size:.8rem;margin-top:8px">الشحن مجاني فوق 1,500 ج.م</p></div>';
      cw.querySelectorAll('[data-inc]').forEach(function(b){b.addEventListener('click',function(){var c=readCart();c[+b.dataset.inc].q++;writeCart(c);render();});});
      cw.querySelectorAll('[data-dec]').forEach(function(b){b.addEventListener('click',function(){var c=readCart();var i=+b.dataset.dec;c[i].q--;if(c[i].q<1)c.splice(i,1);writeCart(c);render();});});
      cw.querySelectorAll('[data-rm]').forEach(function(b){b.addEventListener('click',function(){var c=readCart();c.splice(+b.dataset.rm,1);writeCart(c);render();});});
    }
    render();
  }
});
document.addEventListener('DOMContentLoaded',function(){
  var co=document.getElementById('co');
  if(co){
    window.__khyatFormAt=Date.now();
    var sum=document.getElementById('cosum');
    function paint(){
      var c=readCart(),sub=c.reduce(function(s,i){return s+i.price*i.q;},0);
      var ful=co.querySelector('input[name=ful]:checked').value;
      var ship=ful==='pickup'?0:(sub>=1500?0:60);
      document.getElementById('addrbox').style.display=ful==='pickup'?'none':'';
      if(!c.length){sum.innerHTML='<div class="summary"><p>السلة فاضية.</p><p style="margin-top:12px"><a class="btn btn-primary" href="shop.html">تسوق</a></p></div>';return;}
      var rows=c.map(function(i){return '<dl><dt>'+i.name+' × '+i.q+'</dt><dd>'+money(i.price*i.q)+'</dd></dl>';}).join('');
      sum.innerHTML='<div class="summary"><h3 style="font-size:1rem;margin-bottom:10px">ملخص الطلب</h3>'+rows+
        '<dl><dt>الشحن</dt><dd>'+(ship?money(ship):'مجاني')+'</dd></dl><div class="total"><span>الإجمالي</span><span>'+money(sub+ship)+'</span></div></div>';
    }
    co.querySelectorAll('input[name=ful]').forEach(function(r){r.addEventListener('change',paint);});
    paint();
    co.addEventListener('submit',function(e){
      e.preventDefault();
      var err=document.getElementById('coerr');
      var name=co.elements.name.value.trim(),phone=co.elements.phone.value.trim();
      var ful=co.querySelector('input[name=ful]:checked').value;
      var addr=co.elements.address.value.trim();
      var bad=[];
      if(!name)bad.push('الاسم');if(!phone)bad.push('الموبايل');
      if(ful==='delivery'&&!addr)bad.push('العنوان');
      if(bad.length){err.textContent='ناقص: '+bad.join('، ');return;}
      if(!/^01[0-9]{9}$/.test(phone.replace(/\s/g,''))){err.textContent='رقم الموبايل لازم يبدأ بـ01 ويكون 11 رقم.';return;}
      err.textContent='';
      var c=readCart();if(!c.length){err.textContent='السلة فاضية.';return;}
      var sub=c.reduce(function(s,i){return s+i.price*i.q;},0);
      var ship=ful==='pickup'?0:(sub>=1500?0:60);
      var total=sub+ship;
      var hp=co.elements.hp?co.elements.hp.value:'';
      if(hp){err.textContent='مشكلة في الطلب.';return;}
      var opened=window.__khyatFormAt||Date.now();
      if(Date.now()-opened<2500){err.textContent='استنى لحظة وجرّب تاني.';return;}
      if(window.__khyatSending){return;}
      if(window.KHYAT_TURNSTILE_KEY){
        var tk=document.querySelector('[name="cf-turnstile-response"]');
        if(!tk||!tk.value){err.textContent='لازم تأكد إنك مش روبوت الأول.';return;}
      }
      window.__khyatSending=true;
      var d=new Date();
      var ref='KHY-'+String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'-'+String(Math.floor(Math.random()*9000)+1000);
      var SUPA='https://itovzyikmqnymswrqfij.supabase.co';
      var SKEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0b3Z6eWlrbXFueW1zd3JxZmlqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2NTQ0NjksImV4cCI6MjExNDIzMDQ2OX0.uJWl2I6AwcVbLR2C_b10pO0IMlSgLE9wccQNwE7B50U';
      var hdr={apikey:SKEY,Authorization:'Bearer '+SKEY,'Content-Type':'application/json',Prefer:'return=minimal'};
      var PROD={};
      var btn=co.querySelector('button[type=submit]');
      if(btn){btn.disabled=true;btn.textContent='بنسجّل الطلب…';}
      fetch(SUPA+'/rest/v1/products?select=id,slug&hidden=eq.false',{headers:{apikey:SKEY,Authorization:'Bearer '+SKEY}})
       .then(function(r){return r.ok?r.json():[];})
       .catch(function(){return [];})
       .then(function(list){ (list||[]).forEach(function(p){PROD[p.slug]=p.id;});
      var oid=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return (c==='x'?r:(r&0x3|0x8)).toString(16);}));
      return fetch(SUPA+'/rest/v1/orders',{method:'POST',headers:hdr,body:JSON.stringify({
        id:oid,ref:ref,customer_name:name,customer_phone:phone,fulfilment:ful,
        address:(ful==='pickup'?null:addr),payment:'cash',note:(co.elements.note?co.elements.note.value.trim():null),
        status:'new',total:total
      })}).then(function(r){
        if(!r.ok) return r.json().then(function(j){throw new Error(j.message||'فشل تسجيل الطلب');});
        return true;
      }).then(function(){
        var items=c.map(function(i){return {order_id:oid,product_id:PROD[i.id]||null,name:i.name,size:i.size,qty:i.q,price:i.price};});
        return fetch(SUPA+'/rest/v1/order_items',{method:'POST',headers:{apikey:SKEY,Authorization:'Bearer '+SKEY,'Content-Type':'application/json'},body:JSON.stringify(items)}).then(function(r2){
          if(!r2.ok) throw new Error('فشل تسجيل الأصناف');
          return {oid:oid};
        });
      });}).then(function(res){
        try{var all=JSON.parse(localStorage.getItem('khyat-orders')||'[]');all.unshift({id:ref,at:d.toISOString(),name:name,phone:phone,ful:ful,address:addr,pay:'cash',items:c,total:total,status:'new'});localStorage.setItem('khyat-orders',JSON.stringify(all));}catch(e){}
        window.__khyatSending=false;
        writeCart([]);
        co.innerHTML='<div class="summary"><h2 style="font-size:1.3rem">تم استلام طلبك</h2>'+
          '<p style="margin-top:10px">رقم الطلب <b>'+ref+'</b>. الطلب وصل للمحل، وهنكلمك على '+phone+' لتأكيده.</p>'+
          '<p style="margin-top:10px" class="muted">الدفع: كاش عند الاستلام · '+(ful==='pickup'?'استلام من الفرع':'توصيل')+'</p>'+
          '<p style="margin-top:16px"><a class="btn btn-primary" href="shop.html">كمّل تسوق</a> <a class="btn btn-ghost" href="account.html">طلباتي</a></p></div>';
        sum.innerHTML='';
        toast('تم استلام الطلب');
      }).catch(function(ex){
        window.__khyatSending=false;
        err.textContent='مش قادر أسجّل الطلب دلوقتي. جرّب تاني أو كلّمنا. ('+(ex.message||'')+')';
        if(btn){btn.disabled=false;btn.textContent='تأكيد الطلب';}
      });
    });
  }
  var ob=document.getElementById('orders');
  if(ob){try{var all=JSON.parse(localStorage.getItem('khyat-orders')||'[]');
    if(all.length){ob.innerHTML='<h3 style="font-size:1rem">آخر طلباتك</h3>'+all.map(function(o){
      var st={pending:'قيد المراجعة',confirmed:'مؤكد',onway:'جاي في الطريق',done:'تم'}[o.status]||o.status;
      return '<div style="border-top:1px solid var(--line);margin-top:10px;padding-top:10px"><b>'+o.id+'</b><div class="muted" style="font-size:.85rem">'+o.items.length+' قطعة · '+money(o.total)+' · '+st+'</div></div>';
    }).join('');}}catch(e){}}
});

/* sticky bar on checkout: finishes the order */
document.addEventListener('DOMContentLoaded',function(){
  var btn=document.getElementById('cobar'); if(!btn)return;
  var tot=document.getElementById('cobar-total');
  function sum(){
    var cart=readCart(); var sub=cart.reduce(function(s,i){return s+i.price*i.q;},0);
    var pick=document.querySelector('input[name=ful][value=pickup]');
    var ship=(sub>=1500||(pick&&pick.checked)||!sub)?0:60;
    if(tot)tot.textContent=(sub+ship).toLocaleString('en-US');
  }
  sum();
  document.querySelectorAll('input[name=ful]').forEach(function(r){r.addEventListener('change',sum);});
  btn.addEventListener('click',function(){
    var f=document.getElementById('co');
    if(!f){btn.parentNode.style.display='none';return;}
    if(f.requestSubmit)f.requestSubmit(); else f.submit();
  });
  new MutationObserver(function(){ if(!document.getElementById('co')) btn.parentNode.style.display='none'; })
    .observe(document.body,{childList:true,subtree:true});
});
