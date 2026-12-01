import http from 'node:http';
import crypto from 'node:crypto';
import { URL } from 'node:url';

const clientId=process.env.GOOGLE_CLIENT_ID;
const clientSecret=process.env.GOOGLE_CLIENT_SECRET;
if(!clientId||!clientSecret){console.error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first.');process.exit(1)}
const port=8787;
const redirect=`http://localhost:${port}/oauth2callback`;
const state=crypto.randomBytes(24).toString('hex');
const scope='https://www.googleapis.com/auth/drive';
const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
auth.searchParams.set('client_id',clientId);auth.searchParams.set('redirect_uri',redirect);auth.searchParams.set('response_type','code');auth.searchParams.set('scope',scope);auth.searchParams.set('access_type','offline');auth.searchParams.set('prompt','consent');auth.searchParams.set('state',state);
console.log('\nOpen this URL in the Google account whose Drive will store CBT files:\n\n'+auth+'\n');
const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,redirect); if(u.pathname!=='/oauth2callback'){res.writeHead(404);res.end();return;}
    if(u.searchParams.get('state')!==state){res.writeHead(400);res.end('Invalid state');return;}
    const code=u.searchParams.get('code'); if(!code){res.writeHead(400);res.end('No code');return;}
    const body=new URLSearchParams({client_id:clientId,client_secret:clientSecret,code,grant_type:'authorization_code',redirect_uri:redirect});
    const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
    const j=await r.json();
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<h2>Berhasil.</h2><p>Kembali ke terminal. Anda boleh menutup tab ini.</p>');
    if(!r.ok){console.error(j);process.exit(1)}
    console.log('\nGOOGLE_REFRESH_TOKEN='+j.refresh_token+'\n');
    server.close(()=>process.exit(0));
  }catch(e){console.error(e);process.exit(1)}
});
server.listen(port,'127.0.0.1',()=>console.log(`\nWaiting for Google callback on ${redirect} ...\n`));
