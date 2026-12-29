import admin from 'firebase-admin';
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';

const response = (status, data) => new Response(JSON.stringify(data), {
  status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store'}
});
const cutoff = Date.parse('2027-01-04T00:00:00-03:00');
function period(now) {
  const d = new Date(now - 3*3600000);
  return d.getUTCFullYear()*12 + d.getUTCMonth() - (d.getUTCDate()<4?1:0);
}
const hash = value => createHash('sha256').update(String(value)).digest();
export default async request => {
  if(request.method !== 'POST') return response(405,{ok:false});
  // Preview deployments must never touch the real billing state.
  if(process.env.LICENSE_ENFORCEMENT_ENABLED !== 'true' ||
     !process.env.LICENSE_PRODUCTION_HOST ||
     new URL(request.url).hostname !== process.env.LICENSE_PRODUCTION_HOST ||
     !process.env.LICENSE_PROVIDER_UID || !process.env.LICENSE_PROVIDER_PASSWORD ||
     !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return response(200,{ok:true,pending:false,provider:false});
  const token = /^Bearer (\S+)$/.exec(request.headers.get('authorization')||'')?.[1];
  if(!token) return response(401,{ok:false});
  try {
    if(!admin.apps.length) admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))});
    const identity = await admin.auth().verifyIdToken(token,true);
    const db = admin.firestore(), uid = identity.uid;
    const profile = await db.collection('usuarios').doc(uid).get();
    if(!profile.exists || profile.data().activo !== true || !['Admin','Encargado','Vendedor'].includes(profile.data().rol)) return response(403,{ok:false});
    const provider = uid === process.env.LICENSE_PROVIDER_UID && profile.data().rol === 'Admin';
    const input = await request.json().catch(()=>({}));
    const action = input.action;
    if(action === 'pay' && !provider) return response(403,{ok:false});
    if(!['open','accept','pay','status'].includes(action)) return response(400,{ok:false});
    const now = Date.now(), month = period(now);
    const ref = db.collection('licencia_privada').doc('martinelli');
    const ticketId = action==='open' ? randomUUID() : String(input.ticket||'');
    if(action==='accept' && !/^[0-9a-f-]{36}$/.test(ticketId)) return response(400,{ok:false});
    const ticketRef = ['open','accept'].includes(action) ? ref.collection('avisos').doc(ticketId) : null;
    const rateRef = ref.collection('intentos').doc(uid);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref), old = snap.data() || {};
      const paidThrough = Number(old.paidThrough ?? -1);
      const pending = now >= cutoff && paidThrough < month;
      const count = old.period === month ? Math.max(0, Number(old.count)||0) : 0;
      const base = {ok:true,pending,provider,count,duration:count>=15?20:10};
      if(action === 'pay') {
        if(!pending) return base;
        const rate = (await tx.get(rateRef)).data()||{};
        const recent = now-Number(rate.start||0)<15*60000;
        if(recent && Number(rate.failures||0)>=5) return {status:429,ok:false,message:'Demasiados intentos. Intentá más tarde.'};
        if(typeof input.password!=='string' || input.password.length>256 ||
           !timingSafeEqual(hash(input.password),hash(process.env.LICENSE_PROVIDER_PASSWORD))) {
          tx.set(rateRef,{start:recent?rate.start:now,failures:recent?Number(rate.failures||0)+1:1});
          return {status:403,ok:false,message:'Credencial incorrecta.'};
        }
        tx.set(ref,{paidThrough:month,period:month,count:0,paidAt:admin.firestore.FieldValue.serverTimestamp(),paidBy:uid},{merge:true});
        tx.delete(rateRef);
        return {...base,pending:false,count:0,duration:10};
      }
      if(!pending || action==='status')return base;
      if(action==='open'){
        const id=ticketId, duration=base.duration;
        tx.set(ticketRef,{id,uid,month,readyAt:now+duration*1000,expiresAt:now+30*60000,deleteAfter:admin.firestore.Timestamp.fromMillis(now+30*60000)});
        return {...base,ticket:id};
      }
      const ticket = (await tx.get(ticketRef)).data()||{};
      if(ticket.uid!==uid || ticket.id!==input.ticket || ticket.month!==month || now<ticket.readyAt || now>ticket.expiresAt)
        return {status:409,ok:false,message:'Volvé a abrir el aviso.'};
      tx.set(ref,{period:month,count:count+1},{merge:true});
      tx.delete(ticketRef);
      return {...base,count:count+1};
    });
    const {status=200,...data}=result;
    return response(status,data);
  }catch(e){
    console.warn('Licencia: solicitud no completada',e.code||e.name);
    return response(503,{ok:false,message:'No se pudo consultar la licencia.'});
  }
};
