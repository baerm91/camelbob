import crypto from 'node:crypto';
import express from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { put } from '@vercel/blob';
import { tokenHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/token.js';
import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';

const issuer = 'https://camelbob.vercel.app';
const resource = issuer + '/mcp';
const clientId = 'https://chatgpt.com/oauth/client.json';
const callback = 'https://chatgpt.com/connector_platform_oauth_redirect';
const scopes = ['gm', 'offline_access'];
const metadata = issuer + '/.well-known/oauth-protected-resource/mcp';

async function consume(id, days) {
  // A create-only write is atomic across Vercel instances. Store no token material.
  try {
    await put('oauth/used/' + id, '1', {access:'private', addRandomSuffix:false, allowOverwrite:false, ttlDays:days});
  } catch (error) {
    if (/already exists|overwrite|precondition/i.test(error.message)) throw new InvalidGrantError();
    console.error('OAuth storage unavailable', error.name);
    throw error;
  }
}

function consent(res, nonce, wrong = false) {
  res.status(wrong ? 403 : 200).type('html').send(`<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Camelbob · Spielleitung</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#10141d;color:#eef1f7;font:16px/1.5 system-ui;display:grid;place-items:center;min-height:100dvh}
main{width:min(100%,460px);padding:24px}h1{font: bold 28px Georgia;color:#ffdd98}small{color:#c4cbd7}
input,button{width:100%;padding:12px;border:1px solid #596478;border-radius:10px;font:inherit;margin:7px 0}
input{background:#1b2230;color:white}button{background:#f4c66b;color:#211a0d;font-weight:bold;cursor:pointer}
button[value=no]{background:transparent;color:#ddd}p[role]{color:#ffb6ad}
</style><main><small>CAMELBOB · SPIELLEITUNG</small><h1>ChatGPT verbinden</h1>
<p>ChatGPT darf die Partie lesen, einschließlich geheimer Nachrichten, Szenen erzählen, Proben anfordern und Helden, Gegner und Belohnungen ändern.</p>
<p>Der Gruppenchat bleibt privat. ChatGPT kann die Partie nicht zurücksetzen.</p>
<form method="post" action="/oauth/approve"><input type="hidden" name="nonce" value="${nonce}">
<label>Spielleiterschlüssel<input type="password" name="secret" autocomplete="current-password" required></label>
${wrong ? '<p role="alert">Der Schlüssel stimmt nicht. Verwende GM_SECRET aus deiner Zugangsdaten-Datei.</p>' : ''}
<small>Verwende GM_SECRET aus .online/access.env. Die Raum-PIN ist nur für Spieler.</small>
<button name="decision" value="yes">Spielleitung erlauben</button>
<button name="decision" value="no" formnovalidate>Abbrechen</button></form></main></html>`);
}

export function mountOAuth(app, {secret, signingKey, useOnce=consume}) {
  if (!secret || !signingKey || signingKey.length < 40) throw new Error('OAuth-Konfiguration fehlt');
  const key = Buffer.from(signingKey);
  const sign = (kind, fields, ttl) => new SignJWT(fields).setProtectedHeader({alg:'HS256',typ:kind})
    .setIssuer(issuer).setAudience(resource).setSubject('gm').setIssuedAt()
    .setJti(crypto.randomUUID()).setExpirationTime(ttl).sign(key);
  async function check(kind, token) {
    try {
      return (await jwtVerify(token,key,{issuer,audience:resource,subject:'gm',algorithms:['HS256'],typ:kind,
        requiredClaims:['exp','iat','jti']})).payload;
    } catch { throw new InvalidGrantError(); }
  }
  const clientSecret = id => crypto.createHmac('sha256',key).update('client:'+id).digest('base64url');
  async function getClient(id) {
    if (id === clientId) return {client_id:id, redirect_uris:[callback]};
    try {
      const client = await check('client',id);
      return {client_id:id,redirect_uris:[callback],client_secret:client.method==='none'?undefined:clientSecret(id)};
    } catch { return undefined; }
  }
  app.get(['/.well-known/oauth-protected-resource','/.well-known/oauth-protected-resource/mcp'],(_,res)=>
    res.json({resource,authorization_servers:[issuer],scopes_supported:['gm'],resource_name:'Camelbob'}));
  app.get('/.well-known/oauth-authorization-server',(_,res)=>res.json({
    issuer,authorization_endpoint:issuer+'/oauth/authorize', token_endpoint:issuer+'/oauth/token',
    registration_endpoint:issuer+'/oauth/register', authorization_response_iss_parameter_supported:true,
    client_id_metadata_document_supported:true, response_types_supported:['code'],
    grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],
    scopes_supported:scopes,token_endpoint_auth_methods_supported:['none','client_secret_post']
  }));
  app.use('/oauth', (req,res,next)=>{
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://chatgpt.com"});
    next();
  });
  app.post('/oauth/register',async(req,res)=>{
    const {redirect_uris,token_endpoint_auth_method:method='none'}=req.body||{};
    if (!Array.isArray(redirect_uris) || redirect_uris.length!==1 || redirect_uris[0]!==callback ||
        !['none','client_secret_post'].includes(method)) return res.status(400).json({error:'invalid_client_metadata'});
    const id=await sign('client',{method},'365d');
    res.status(201).json({client_id:id,redirect_uris,token_endpoint_auth_method:method,
      grant_types:['authorization_code','refresh_token'],response_types:['code'],
      ...(method==='none'?{}:{client_secret:clientSecret(id),client_secret_expires_at:0})});
  });
  const cookie='__Host-camel-consent';
  const options={secure:true,httpOnly:true,sameSite:'lax',path:'/'};
  const redirect=(res,request,params)=>{
    res.clearCookie(cookie,options);
    const url=new URL(callback);
    url.search=new URLSearchParams({...params,iss:issuer,state:request.state});
    res.redirect(303,url.href);
  };
  app.get('/oauth/authorize',async(req,res)=>{
    const q=req.query;
    if (!await getClient(q.client_id) || q.redirect_uri!==callback || typeof q.state!=='string' || !q.state || q.state.length>1200)
      return res.status(400).send('Ungültige ChatGPT-Anfrage.');
    if (q.response_type!=='code' || q.code_challenge_method!=='S256' || typeof q.code_challenge!=='string' ||
        !/^[\w-]{43}$/.test(q.code_challenge) || (q.resource!==undefined && q.resource!==resource))
      return redirect(res,q,{error:'invalid_request'});
    const requested=String(q.scope||'gm').split(' ').filter(Boolean);
    if (!requested.includes('gm') || requested.some(s=>!scopes.includes(s))) return redirect(res,q,{error:'invalid_scope'});
    const nonce=crypto.randomUUID();
    const flow=await sign('consent',{nonce,state:q.state,client:q.client_id,challenge:q.code_challenge,scope:requested.join(' ')},'10m');
    res.cookie(cookie,flow,{...options,maxAge:600000});
    consent(res,nonce);
  });
  app.post('/oauth/approve',express.urlencoded({extended:false,limit:'8kb'}),async(req,res)=>{
    const raw=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(cookie+'='));
    const flow=await check('consent',raw?.slice(cookie.length+1)).catch(()=>null);
    if (!flow || req.headers.origin!==issuer || req.body.nonce!==flow.nonce)
      return res.status(400).send('Bitte starte die Verbindung in ChatGPT erneut.');
    if (req.body.decision!=='yes') return redirect(res,flow,{error:'access_denied'});
    const supplied=Buffer.from(String(req.body.secret||'').trim());
    if (supplied.length!==Buffer.byteLength(secret) || !crypto.timingSafeEqual(supplied,Buffer.from(secret)))
      return consent(res,flow.nonce,true);
    const {client,challenge,scope}=flow;
    const code=await sign('code',{client,challenge,scope},'2m');
    redirect(res,flow,{code});
  });

  async function issue(grant, client, target, days) {
    if (grant.client!==client.client_id || (target && target.href!==resource)) throw new InvalidGrantError();
    await useOnce(grant.jti,days);
    const fields={client:grant.client,scope:grant.scope};
    return {access_token:await sign('at+jwt',fields,'1h'),token_type:'Bearer',expires_in:3600,
      scope:grant.scope,...(grant.scope.split(' ').includes('offline_access')?
        {refresh_token:await sign('refresh',fields,'30d')}:{})};
  }
  app.use('/oauth/token',tokenHandler({provider:{
    clientsStore:{getClient},
    async challengeForAuthorizationCode(client,code) {
      return (await check('code',code)).challenge;
    },
    async exchangeAuthorizationCode(client,code,verifier,uri,target) {
      if (uri!==callback) throw new InvalidGrantError();
      return issue(await check('code',code),client,target,1);
    },
    async exchangeRefreshToken(client,token,requested,target) {
      const grant=await check('refresh',token);
      if (requested?.some(s=>!grant.scope.split(' ').includes(s))) throw new InvalidGrantError();
      return issue(grant,client,target,31);
    }
  }}));
  return async (req,res,next)=>{
    const bearer=/^Bearer (\S+)$/i.exec(req.headers.authorization||'');
    const grant=bearer && await check('at+jwt',bearer[1]).catch(()=>null);
    if (grant?.scope?.split(' ').includes('gm')) {
      req.oauthGM=true;
      return next();
    }
    res.set('WWW-Authenticate',`Bearer resource_metadata="${metadata}", scope="gm"`);
    res.status(401).json({error:'invalid_token'});
  };
}
