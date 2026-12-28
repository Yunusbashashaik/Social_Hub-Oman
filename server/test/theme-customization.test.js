import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { CARD_THEMES, FOOTER_THEMES, DEFAULT_CARD_THEME, DEFAULT_FOOTER_THEME,
  isThemeSettings, normalizeThemeSettings, isOriginalTheme, normalizePopular } from '../../shared/themeCustomization.js';
import { BUTTON_HOVER_EFFECTS, DEFAULT_BUTTON_HOVER, normalizeButtonHover } from '../../shared/buttonHover.js';
import { isActiveOffer, isExpiredOffer, normalizeOfferType } from '../../shared/offers.js';
import { createSchema, getSettings, validateSettings, validateService, serviceFromRow } from '../src/mysql/store.js';
import { createApp } from '../src/mysql/app.js';
import { hashPassword } from '../src/mysql/auth.js';

test('eight independent themes preserve original default and validate all values', () => {
  assert.equal(CARD_THEMES.length,8);assert.equal(FOOTER_THEMES.length,8);
  for (const item of CARD_THEMES) assert.ok(isThemeSettings('cardTheme',{...DEFAULT_CARD_THEME,theme:item.id}));
  for (const item of FOOTER_THEMES) assert.ok(isThemeSettings('footerTheme',{...DEFAULT_FOOTER_THEME,theme:item.id}));
  assert.ok(isOriginalTheme('cardTheme',undefined));assert.ok(isOriginalTheme('footerTheme',undefined));
  assert.deepEqual(normalizeThemeSettings('cardTheme',null),DEFAULT_CARD_THEME);
  for (const cardTheme of [{width:159},{height:561},{width:'220'},{layout:'diagonal'},{sizeMode:'random'},{theme:'other'},{colorValue:'url(https://example.com)'},{animation:'false'},{intensity:101},{button:'invalid'}]) {
    assert.throws(()=>validateSettings({cardTheme}),/Invalid cardTheme/);
  }
  for (const footerTheme of [{primary:'#abc'},{density:'max'},{speed:'turbo'},{glow:-1},{developer:1},{unknown:true}]) {
    assert.throws(()=>validateSettings({footerTheme}),/Invalid footerTheme/);
  }
});

test('all five independent hover choices validate and old settings stay unchanged', () => {
  assert.equal(BUTTON_HOVER_EFFECTS.length,5);
  assert.equal(normalizeButtonHover(undefined),DEFAULT_BUTTON_HOVER);
  assert.equal(normalizeButtonHover('invalid'),DEFAULT_BUTTON_HOVER);
  for(const item of BUTTON_HOVER_EFFECTS)assert.equal(validateSettings({buttonHover:item.id}).buttonHover,item.id);
  for(const buttonHover of ['invalid',{},true,null,'<script>'])assert.throws(()=>validateSettings({buttonHover}),/Invalid button hover/);
});

test('Popular and New Year offer are independent, old rows default to false, expiry follows existing offers', () => {
  assert.equal(normalizePopular('true'),true);assert.equal(normalizePopular('0'),false);
  assert.throws(()=>normalizePopular('yes'),/Popular/);
  assert.equal(serviceFromRow({id:'old',price_month:1,price_year:8}).popular,false);
  const future=new Date(Date.now()+86400000).toISOString();
  const service=validateService({nameEn:'Fixture',prices:{month:1,year:8},popular:'true',offerType:'newYear',offerExpiresAt:future});
  assert.equal(service.popular,true);assert.equal(service.offerType,'newYear');assert.ok(isActiveOffer(service));
  assert.ok(isExpiredOffer(service,Date.parse(future)+1));
  assert.equal(normalizeOfferType('New Year Offer'),'newYear');
  assert.equal(validateService({descriptionEn:'Other edit'},service).popular,true);
  assert.equal(validateService({popular:false},service).offerType,'newYear');
  assert.throws(()=>validateService({nameEn:'Fixture',prices:{month:1,year:8},offerType:'newYear'}),/expiry/);
});

test('MySQL additive schema upgrade runs only when Popular column is missing', async()=>{
  let exists=false,alters=0;
  const db={query:async sql=>{
    if(sql.startsWith('SHOW COLUMNS')) return [exists?[{Field:'popular'}]:[]];
    if(sql.startsWith('ALTER TABLE services')){exists=true;alters++;}
    return [[]];
  }};
  await createSchema(db);await createSchema(db);
  assert.equal(alters,1);
});

test('API saves theme settings independently, protects authentication, and preserves values after restart/reset',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'oman-theme-test-'));
  const rows=new Map([['complaintEmail','"original@example.com"'],['seasonal',JSON.stringify({enabled:true,season:'autumn',speed:'slow',size:'medium',density:'high'})]]);
  const hash=await hashPassword('test-only-password-123');
  const db={
    query:async sql=>{assert.match(sql,/SELECT .key., value FROM settings/);return [[...rows].map(([key,value])=>({key,value}))];},
    execute:async(sql,args)=>{
      if(sql.startsWith('SELECT * FROM admin_users'))return [[{id:1,password_hash:hash}]];
      if(sql.startsWith('SELECT id FROM admin_users'))return [[{id:1}]];
      assert.match(sql,/INSERT INTO settings/);rows.set(args[0],args[1]);return [{affectedRows:1}];
    },
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  };
  const pool={...db,getConnection:async()=>db};
  let app;
  try {
    app=await createApp(pool,dir);
    const cardTheme={...DEFAULT_CARD_THEME,theme:'gold',layout:'horizontal',sizeMode:'custom',width:310,height:220};
    const footerTheme={...DEFAULT_FOOTER_THEME,theme:'aurora',primary:'#25e9b0',secondary:'#7959ff',speed:'fast'};
    await request(app).put('/api/admin/settings').send({cardTheme}).expect(401);
    await request(app).put('/api/admin/settings').send({buttonHover:'liquid'}).expect(401);
    assert.equal((await getSettings(pool)).buttonHover,'existing');
    assert.equal(rows.has('cardTheme'),false);
    const token=(await request(app).post('/api/admin/login').send({username:'testadmin',password:'test-only-password-123'}).expect(200)).body.token;
    const auth={Authorization:`Bearer ${token}`};
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({footerTheme}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({buttonHover:'liquid'}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({buttonHover:'incorrect'}).expect(400);
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:{width:999},footerTheme:{theme:'gold'}}).expect(400);
    assert.deepEqual((await getSettings(pool)).cardTheme,cardTheme);
    assert.deepEqual((await getSettings(pool)).footerTheme,footerTheme);
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:{speed:'slow'}}).expect(200);
    assert.deepEqual((await getSettings(pool)).cardTheme,{...cardTheme,speed:'slow'});
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:DEFAULT_CARD_THEME}).expect(200);
    app.locals.cleanup();app=await createApp(pool,dir);
    const result=(await request(app).get('/api/settings').expect(200)).body.settings;
    assert.deepEqual(result.cardTheme,DEFAULT_CARD_THEME);assert.deepEqual(result.footerTheme,footerTheme);
    assert.equal(result.buttonHover,'liquid');
    assert.equal(result.complaintEmail,'original@example.com');assert.equal(result.seasonal.season,'autumn');
  }finally {app?.locals.cleanup();await fs.rm(dir,{recursive:true,force:true});}
});
