import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { stationDayStart, stationHour } from '../server/_utils/stationTime.ts'

test('station windows use India time around midnight, independent of host timezone', () => {
  const before = new Date('2026-12-18T18:29:59Z')
  const midnight = new Date('2026-12-18T18:30:00Z')
  assert.equal(stationHour(before), 23)
  assert.equal(stationHour(midnight), 0)
  assert.equal(stationDayStart(midnight).toISOString(), midnight.toISOString())
  assert.equal(stationDayStart(before).toISOString(), '2026-12-17T18:30:00.000Z')
})

test('built homepage has no blocking external styles or eager model, map and PDF bundles', () => {
  const dist = new URL('../dist/', import.meta.url)
  const html = readFileSync(new URL('index.html', dist), 'utf8')
  assert.doesNotMatch(html, /<link[^>]+href="https?:/)
  const assets = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(match => match[1])
  assert.ok(assets.length)
  let jsBytes = 0
  for (const asset of assets) {
    assert.doesNotMatch(asset, /forecast|pdf-receipt|UserNearestStations|mock-db|CartesianChart/i)
    jsBytes += gzipSync(readFileSync(new URL(asset, dist))).length
  }
  assert.ok(jsBytes < 150 * 1024, 'Initial compressed JavaScript exceeded 150 KiB')
})

test('homepage defers the long charging clips and stays within video budgets', () => {
  const assets = new URL('../dist/assets/', import.meta.url)
  const html = readFileSync(new URL('../index.html', assets), 'utf8')
  assert.doesNotMatch(html, /charge-(896|1600)-[^"]+\.mp4/)
  for (const [name, limitKiB] of [['station', 150], ['charge-896', 2048], ['charge-1600', 4096]]) {
    const file = readdirSync(assets).find(f => f.startsWith(name + '-') && f.endsWith('.mp4'))
    assert.ok(file, 'Missing video ' + name)
    assert.ok(statSync(new URL(file, assets)).size <= limitKiB * 1024, name + ' exceeds video budget')
  }
})
