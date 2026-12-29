import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import request from "supertest";
import { fileURLToPath } from "node:url";
import { sendStorefront } from "../src/storefront.js";

const client = fileURLToPath(new URL("../../client/", import.meta.url));
function page(catalog,settings) {
  const app = express();
  app.get("*", (req, res, next) => sendStorefront(req, res, client, catalog,settings).catch(next));
  return request(app);
}

test("first paint uses current public records and escapes embedded markup", async () => {
  const rows = [{ nameEn: "</script>$&", nameAr: "اختبار" }];
  const api = page(() => rows);
  const response = await api.get("/").expect(200).expect("Cache-Control", "no-store");
  const catalog = html => JSON.parse(html.match(/id="initial-public-catalog">([^<]*)<\/script>/)[1]);
  assert.deepEqual(catalog(response.text), rows);
  rows.length = 0;
  assert.deepEqual(catalog((await api.get("/index.html")).text), []);
});

test("complaint page skips the catalog and uses the local store identity", async () => {
  let reads = 0;
  const response = await page(() => { reads++; return []; }).get("/complaint").expect(200);
  assert.equal(reads, 0);
  assert.ok(response.text.includes("https://socialhubomr.com/complaint"));
  assert.doesNotMatch(response.text, /initial-public-catalog|rel="preload" as="image"/);
});


test("first paint embeds only validated public website design on home and complaint", async () => {
  const websiteTheme={theme:"editorial",introSpeed:"cinematic",primaryColor:"#a84c2c"};
  const api=page(()=>[],()=>({websiteTheme,privateValue:"not embedded"}));
  for(const route of ["/","/complaint"]){
    const r=await api.get(route).expect(200);
    const value=JSON.parse(r.text.match(/id="initial-website-theme">([^<]*)<\/script>/)[1]);
    assert.equal(value.theme,"editorial");assert.equal(value.introSpeed,"cinematic");
    assert.equal(value.primaryColor,"#a84c2c");assert.doesNotMatch(r.text,/not embedded/);
  }
});

test("selected website designs skip the original wallpaper preloads", async () => {
  const api = page(() => [], () => ({ websiteTheme: { theme: "jade" } }));
  assert.doesNotMatch((await api.get("/").expect(200)).text, /rel="preload" as="image"/);
  const original = page(() => [], () => ({ websiteTheme: { theme: "original" } }));
  assert.match((await original.get("/").expect(200)).text, /rel="preload" as="image"/);
  assert.doesNotMatch((await original.get("/?websiteThemePreview=test").expect(200)).text, /rel="preload" as="image"/);
});
