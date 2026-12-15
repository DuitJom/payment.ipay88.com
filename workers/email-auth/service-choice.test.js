import test from 'node:test';
import assert from 'node:assert/strict';
import { handleEmailAuth, drainAdminNotifications } from './otp-worker.js';
import { testEnvironment, providerMock, providerState, latestOtp } from './test-support.js';

function setup(t) {
  const env = { ...testEnvironment(), ADMIN_NOTIFY_EMAIL:'admin@example.com', FIREBASE_WEB_API_KEY:'test' };
  const state = providerState();
  const mock = providerMock(state);
  t.mock.method(globalThis, 'fetch', (url, opts) => url.startsWith('https://identitytoolkit.googleapis.com/')
    ? Response.json({users:[{email:'google@example.com',localId:'u1',emailVerified:true}]})
    : mock(url,opts));
  async function post(route, data) {
    const response = await handleEmailAuth(new Request('https://example.com/api/'+route,{
      method:'POST', headers:{Origin:'https://www.duitjom.my','Content-Type':'application/json'},
      body:JSON.stringify(data)
    }),env);
    return response.json();
  }
  return {env, state, post};
}

test('only successful registration and sign-in notify the admin, with masked details', async t => {
  const {env,state,post}=setup(t);
  const email='customer@example.com';
  const profile={fullName:'Test & Customer',mykad:'000000001234',phone:'+60123456789'};
  const data={email,profile,intent:'register',turnstileToken:'one'};
  assert.equal((await post('send-otp',data)).code,'INVALID_PURPOSE');
  assert.equal((await post('send-otp',{...data,purpose:'other'})).code,'INVALID_PURPOSE');
  assert.equal(state.mailjetCalls.length,0);
  const sent=await post('send-otp',{...data,purpose:'application'});
  assert.equal(sent.success,true,JSON.stringify(sent));
  const otp=latestOtp(state);
  const verify={email,challengeId:sent.challengeId,otp};
  assert.equal((await post('verify-otp',{...verify,otp:otp==='000000'?'111111':'000000'})).code,'OTP_INVALID');
  await drainAdminNotifications(env);
  assert.equal(state.mailjetCalls.length,1);
  const result=await post('verify-otp',verify);
  assert.equal(result.success,true,JSON.stringify(result));
  await post('verify-otp',verify);
  await drainAdminNotifications(env);
  assert.equal(state.mailjetCalls.length,2);
  const msg=state.mailjetCalls[1].Messages[0];
  assert.equal(msg.To[0].Email,env.ADMIN_NOTIFY_EMAIL);
  assert.equal(msg.TextPart,'Nama: Test & Customer\nMyKad: ••••1234\nTelefon: ••••6789\nPilihan: Permohonan');
  assert.match(msg.HTMLPart,/Test &amp; Customer/);
  assert.doesNotMatch(JSON.stringify(msg),/000000001234|60123456789|customer@example/);
  env.AUTH_DB.sqlite.exec('UPDATE email_otp_challenges SET created_at=0');
  const link=await post('send-link',{email,purpose:'payment',intent:'login',turnstileToken:'two'});
  assert.equal(link.success,true);
  const token=state.mailjetCalls.at(-1).Messages[0].TextPart.match(/token=([a-f0-9]+)/)[1];
  assert.equal((await post('verify-link',{email,token,challengeId:link.challengeId})).success,true);
  await drainAdminNotifications(env);
  assert.match(state.mailjetCalls.at(-1).Messages[0].TextPart,/Pilihan: Pembayaran/);
  assert.equal(state.mailjetCalls.length,4);
});

test('Google activity rejects stale sign-ins and deduplicates the same login', async t => {
  const {env,state,post}=setup(t);
  const send = auth_time => post('google-activity',{purpose:'payment',idToken:'test.'+btoa(JSON.stringify({
    aud:'duitjom-sign-up-in',sub:'u1',auth_time,firebase:{sign_in_provider:'google.com'}
  }))+'.mock'});
  assert.equal((await send(1)).code,'INVALID_GOOGLE_LOGIN');
  const time=Math.floor(Date.now()/1000);
  assert.equal((await send(time)).success,true);
  await send(time);
  await drainAdminNotifications(env);
  assert.equal(state.mailjetCalls.length,1);
  assert.match(state.mailjetCalls[0].Messages[0].TextPart,/Pilihan: Pembayaran/);
});
