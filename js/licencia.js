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
    if(dialog?.open)dialog.close();
  };
  const make=()=>{
    if(dialog)return;
    dialog=document.createElement('dialog');
    dialog.className='license-dialog';
    dialog.setAttribute('aria-labelledby','license-title');
    dialog.innerHTML=`<header class="license-brand">MARTINELLI AUTOS <span>GESTIÓN COMERCIAL</span></header>
      <div class="license-body"><div class="license-icon" aria-hidden="true">!</div>
      <h2 id="license-title">Suscripción mensual pendiente</h2>
      <p>El período de bonificación de su licencia de uso ha finalizado.</p>
      <p>Por favor, regularice el abono mensual para continuar utilizando el sistema sin interrupciones.</p>
      <div class="license-ring" aria-live="off"><strong data-seconds>10</strong><span>segundos</span></div>
      <p class="license-wait" data-status role="status">Espere para continuar.</p>
      <div data-provider hidden><button type="button" class="license-provider" data-code-button aria-label="Acceso de proveedor">Acceso de proveedor</button><input data-code type="password" inputmode="text" autocomplete="off" placeholder="Código de acceso" hidden></div>
      <form data-pay hidden><label>Confirmación de pago<input data-password type="password" autocomplete="off" required></label><button type="submit">Confirmar pago</button><button type="button" data-cancel>Volver</button><p data-error role="alert"></p></form></div>
      <footer><button data-urgent type="button" class="license-urgent">Continuar por urgencia</button><button data-accept type="button" disabled>Aceptar (10 s)</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    const reveal=()=>{
      if(!active?.provider)return;
      $('[data-pay]').hidden=false; $('[data-code]').hidden=true;
      $('[data-password]').value=''; $('[data-password]').focus();
    };
    dialog.addEventListener('cancel',e=>e.preventDefault());
    dialog.addEventListener('keydown',e=>{if(e.ctrlKey && e.key==='Enter' && active?.provider){e.preventDefault();reveal();}});
    $('[data-code-button]').onclick=()=>{if(active?.provider){$('[data-code]').hidden=false;$('[data-code]').focus();}};
    $('[data-code]').addEventListener('input',e=>{if(e.target.value==='$$$'){e.target.value=''; reveal();}else if(e.target.value.length>=3)e.target.value='';});
    $('[data-cancel]').onclick=()=>{$('[data-pay]').hidden=true;$('[data-password]').value='';};
    $('[data-pay]').onsubmit=async e=>{
      e.preventDefault(); const form=e.currentTarget, submit=form.querySelector('button[type=submit]');
      submit.disabled=true; $('[data-error]').textContent='';
      try{const r=await request('pay',{password:$('[data-password]').value});if(!r.pending)close();}
      catch(err){$('[data-error]').textContent=err.message;}
      finally{$('[data-password]').value='';submit.disabled=false;}
    };
    $('[data-urgent]').onclick=close;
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
      $('[data-provider]').hidden=!data.provider; $('[data-pay]').hidden=true;
      $('[data-code]').hidden=true; $('[data-code]').value=''; $('[data-error]').textContent='';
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
