/* Avisos de licencia. La autoridad del estado y la validación son del servidor. */
(() => {
  let dialog, interval, poll, busy=false, active, demo=false, demoCount=0, demoPaid=false, generation=0;
  const request = async (action, fields={}) => {
    if(demo){
      if(action==='accept') demoCount++;
      if(action==='pay') {demoPaid=true;demoCount=0;}
      return {ok:true,pending:!demoPaid,provider:true,count:demoCount,duration:demoCount>=15?20:10,ticket:'demo'};
    }
    const user=window.fbAuth?.currentUser;
    if(!user)return {pending:false};
    const token=await user.getIdToken();
    const res=await fetch('/.netlify/functions/licencia',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(7000)});
    const data=await res.json();
    if(!res.ok || !data.ok)throw Error(data.message||'Servicio no disponible.');
    return data;
  };
  const close=()=>{
    clearInterval(interval); clearInterval(poll); interval=null; poll=null; active=null;
    if(dialog){const code=dialog.querySelector('[data-code]');code.value='';code.hidden=true;code.disabled=true;if(dialog.open)dialog.close();}
  };
  const make=()=>{
    if(dialog)return;
    dialog=document.createElement('dialog');
    dialog.className='license-dialog';
    dialog.setAttribute('aria-labelledby','license-title');
    dialog.innerHTML=`<header class="license-brand">MARTINELLI AUTOS <span class="license-brand-end">GESTIÓN COMERCIAL<input class="license-code-trigger" data-code type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="3" tabindex="-1" aria-label="Código de gestión" disabled hidden></span></header>
      <div class="license-body"><div class="license-icon" aria-hidden="true">!</div>
      <h2 id="license-title" tabindex="-1" autofocus>Suscripción mensual pendiente</h2>
      <p>El período de bonificación de su licencia de uso ha finalizado.</p>
      <p>Por favor, regularice el abono mensual para continuar utilizando el sistema sin interrupciones.</p>
      <div class="license-ring" aria-live="off"><strong data-seconds>10</strong><span>segundos</span></div>
      <p class="license-wait" data-status role="status">Espere para continuar.</p>
      <form data-pay hidden><label>Confirmación de pago<input data-password type="password" autocomplete="off" required></label><button type="submit">Confirmar pago</button><button type="button" data-cancel>Volver</button><p data-error role="alert"></p></form></div>
      <footer><button data-accept type="button" disabled>Aceptar (10 s)</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    const reveal=()=>{
      if(!active?.provider)return;
      $('[data-pay]').hidden=false; $('[data-code]').hidden=true;
      $('[data-password]').value=''; $('[data-password]').focus();
    };
    dialog.addEventListener('cancel',e=>e.preventDefault());
    dialog.addEventListener('keydown',e=>{if(e.ctrlKey && e.key==='Enter' && active?.provider){e.preventDefault();reveal();}});
    $('[data-code]').addEventListener('input',e=>{if(active?.provider && e.target.value==='$$$'){e.target.value=''; reveal();}else if(e.target.value.length>=3)e.target.value='';});
    $('[data-cancel]').onclick=()=>{$('[data-pay]').hidden=true;$('[data-password]').value='';$('[data-code]').hidden=!active?.provider;};
    $('[data-pay]').onsubmit=async e=>{
      e.preventDefault(); const form=e.currentTarget, submit=form.querySelector('button[type=submit]');
      submit.disabled=true; $('[data-error]').textContent='';
      try{const r=await request('pay',{password:$('[data-password]').value});if(!r.pending)close();}
      catch(err){$('[data-error]').textContent=err.message;}
      finally{$('[data-password]').value='';submit.disabled=false;}
    };
    $('[data-accept]').onclick=async()=>{
      if(!active||$('[data-accept]').disabled)return;
      $('[data-accept]').disabled=true;
      try{await request('accept',{ticket:active.ticket});close();}
      catch(err){$('[data-status]').textContent='No se pudo registrar el aviso; puede continuar.';close();}
    };
  };
  async function open(){
    if(busy||dialog?.open||(!demo&&!window.state?.currentUser))return;
    busy=true; const id=generation;
    try{
      const data=await request('open'); if(!data.pending||id!==generation)return;
      active=data; make();
      const $=s=>dialog.querySelector(s);
      $('[data-pay]').hidden=true;
      $('[data-code]').disabled=!data.provider; $('[data-code]').hidden=!data.provider; $('[data-code]').value=''; $('[data-error]').textContent='';
      const end=performance.now()+data.duration*1000;
      const render=()=>{
        const left=Math.max(0,Math.ceil((end-performance.now())/1000));
        $('[data-seconds]').textContent=left;
        $('[data-accept]').disabled=left>0;
        $('[data-accept]').textContent=left?'Aceptar ('+left+' s)':'Aceptar';
        if(!left){clearInterval(interval);interval=null;$('[data-status]').textContent='Ya puede continuar.';}
      };
      $('[data-status]').textContent='Espere para continuar.';render();
      dialog.showModal();interval=setInterval(render,100);
      if(!demo)poll=setInterval(async()=>{try{const r=await request('status');if(id===generation && !r.pending)close();}catch(_){}},15000);
    }catch(e){console.warn('Aviso de licencia no disponible. La operación continúa.');}
    finally{busy=false;}
  }
  window.licenciaAvisar=()=>{void open();};
  window.licenciaCerrar=()=>{generation++;close();};
  // Demostración aislada: no accede a Firebase ni registra pagos reales.
  if(location.pathname.endsWith('/licencia-demo.html'))window.licenciaDemo={start:()=>{demo=true;void open();},level:()=>{demo=true;demoPaid=false;demoCount=15;close();void open();},reset:()=>{demo=true;demoPaid=false;demoCount=0;close();void open();},count:()=>demoCount};
})();
