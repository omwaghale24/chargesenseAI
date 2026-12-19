import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
