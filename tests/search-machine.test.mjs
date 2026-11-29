import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeSearchUrl } from '../src/lib/machines/search-machine.ts'

const ORIGIN = 'https://llmdeepdive.com'
const BASE = 'https://llmdeepdive.com/tracks/'

test('sanitizeSearchUrl accepts same-origin http(s) paths and rejects blob/scheme/cross-origin URLs', () => {
  assert.equal(sanitizeSearchUrl('/lessons/4-transformer/4.2-self-attention/', ORIGIN, BASE), 'https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/')
  for (const bad of [
    '',
    'blob:https://llmdeepdive.com/00000000-0000-0000-0000-000000000000',
    'javascript:alert(1)',
    '//evil.example/x',
    '\\\\evil.example/x',
    'https://evil.example/lessons/0/0.1/',
    'https://llmdeepdive.com//evil.example/',
  ]) {
    assert.equal(sanitizeSearchUrl(bad, ORIGIN, BASE), null, `accepted ${bad}`)
  }
})
