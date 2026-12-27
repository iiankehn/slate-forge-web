// Preload only on the disposable test runner with a fresh fixture.
import {writeFileSync} from 'node:fs';
import {fixture} from './provider-fixture.mjs';
import assert from 'node:assert/strict';
assert.equal(process.env.ORIGIN,'https://forge.test:8443');
const {config,request}=await fixture(process.env.ORIGIN);
writeFileSync('/tls/providers.json',JSON.stringify(config),{flag:'wx',mode:0o600});
globalThis.fetch=request;
