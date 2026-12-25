import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3888';

async function run() {
  // 1. Health check
  const healthRes = await fetch(`${BASE}/api/health`);
  assert.equal(healthRes.status, 200, 'health status should be 200');
  const health = await healthRes.json();
  assert.equal(health.ok, true, 'health.ok should be true');

  // 2. Create room
  const createRes = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: '测试群投票房间',
      creatorName: '小明',
      filters: { origin: '上海', holidayType: 'normal_weekend', days: 2, maxHours: 3 },
      candidates: [
        { destination: { id: 'quzhou-zhejiang', name: '浙江衢州' }, quietIndex: 87 },
        { destination: { id: 'jixi-anhui', name: '安徽绩溪' }, quietIndex: 91 },
      ],
    }),
  });
  assert.equal(createRes.status, 201, 'create room should return 201');
  const created = await createRes.json();
  assert.ok(created.id, 'room id should exist');

  // 3. Submit votes (two friends + one update)
  const v1 = await fetch(`${BASE}/api/rooms/${created.id}/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterName: '小红',
      destinationId: 'quzhou-zhejiang',
      choice: 'go',
      comment: '想吃鸭头和烤饼！',
    }),
  });
  assert.equal(v1.status, 200);

  const v2 = await fetch(`${BASE}/api/rooms/${created.id}/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterName: '老王',
      destinationId: 'jixi-anhui',
      choice: 'go',
      comment: '高铁 2h 很香',
    }),
  });
  assert.equal(v2.status, 200);

  // Upsert same voter on same destination
  const v3 = await fetch(`${BASE}/api/rooms/${created.id}/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterName: '小红',
      destinationId: 'quzhou-zhejiang',
      choice: 'maybe',
      comment: '怕有点辣，备选吧',
    }),
  });
  assert.equal(v3.status, 200);

  // 4. Verify persistence via GET
  const getRes = await fetch(`${BASE}/api/rooms/${created.id}`);
  assert.equal(getRes.status, 200);
  const loaded = await getRes.json();
  assert.equal(loaded.votes.length, 2, 'upsert should keep 2 total votes');
  const xh = loaded.votes.find((v) => v.voterName === '小红');
  assert.equal(xh?.choice, 'maybe', 'updated choice should be persisted');

  // 5. Verify SPA index served
  const htmlRes = await fetch(`${BASE}/`);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes('避人去哪'), 'root HTML should contain app title');

  console.log(`✅ All API & SPA smoke checks passed on ${BASE} (roomId=${created.id})`);
}

run().catch((err) => {
  console.error('❌ Smoke test failed:', err);
  process.exit(1);
});
