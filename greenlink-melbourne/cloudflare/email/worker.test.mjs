import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const endpoint = 'https://example.workers.dev/send-email'
const tokenFor = (uid = 'test-admin') => ['test-header', Buffer.from(JSON.stringify({ sub: uid })).toString('base64url'), 'test-signature'].join('.')
const env = { SENDGRID_API_KEY: 'test-mail-credential', SENDGRID_FROM_EMAIL: 'sender@example.com' }
const validData = () => ({
  to: 'recipient@example.com', subject: 'Volunteer information', message: 'Please see the attached guide.',
  attachment: { filename: 'project-guide.txt', content: Buffer.from('GreenLink volunteer guide').toString('base64') }
})
const requestFor = (data = validData(), options = {}) => new Request(endpoint, {
  method: 'POST',
  headers: { Origin: 'http://localhost:5173', Authorization: `Bearer ${tokenFor()}`, 'Content-Type': 'application/json', ...options.headers },
  body: typeof data === 'string' ? data : JSON.stringify(data)
})
const profile = (role = 'admin') => Response.json({ fields: { role: { stringValue: role } } })

async function withFetch(handler, run) {
  const previous = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return handler(url, options, calls)
  }
  try { await run(calls) } finally { globalThis.fetch = previous }
}

test('health check and preflight never contact Firebase or SendGrid', async () => {
  await withFetch(() => { throw new Error('Network must not be called') }, async calls => {
    const health = await worker.fetch(new Request('https://example.workers.dev/'), env)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { message: 'GreenLink email API is running.' })
    const preflight = await worker.fetch(new Request(endpoint, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } }), env)
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173')
    assert.equal(calls.length, 0)
  })
})

test('missing and malformed login credentials cannot send email', async () => {
  await withFetch(() => { throw new Error('Network must not be called') }, async calls => {
    for (const Authorization of ['', 'Bearer invalid', 'Bearer a.b.c']) {
      const response = await worker.fetch(requestFor(validData(), { headers: { Authorization } }), env)
      assert.equal(response.status, 401)
    }
    assert.equal(calls.length, 0)
  })
})

test('a rejected Firebase token cannot be authenticated merely by decoding its claims', async () => {
  await withFetch(() => new Response(null, { status: 401 }), async calls => {
    const response = await worker.fetch(requestFor(), env)
    assert.equal(response.status, 401)
    assert.equal(calls.length, 1)
    assert.match(calls[0].url, /^https:\/\/firestore\.googleapis\.com\//)
    assert.equal(calls[0].options.headers.Authorization, `Bearer ${tokenFor()}`)
  })
})

test('normal users and missing or inaccessible admin profiles cannot send', async () => {
  for (const result of [() => profile('user'), () => Response.json({}), () => new Response(null, { status: 404 }), () => new Response(null, { status: 403 })]) {
    await withFetch(result, async calls => {
      const response = await worker.fetch(requestFor({ ...validData(), role: 'admin' }), env)
      assert.equal(response.status, 403)
      assert.equal(calls.length, 1)
    })
  }
})

test('Firebase connection failures fail closed without contacting SendGrid', async () => {
  await withFetch(() => { throw new Error('Firebase unavailable') }, async calls => {
    const response = await worker.fetch(requestFor(), env)
    assert.equal(response.status, 503)
    assert.equal(calls.length, 1)
  })
})

test('unknown origins are denied and a configured hosted origin is accepted', async () => {
  await withFetch(() => { throw new Error('Network must not be called') }, async calls => {
    const denied = await worker.fetch(requestFor(validData(), { headers: { Origin: 'https://other.example' } }), env)
    assert.equal(denied.status, 403)
    assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null)
    assert.equal(calls.length, 0)
    const configured = await worker.fetch(new Request(endpoint, { method: 'OPTIONS', headers: { Origin: 'https://greenlink.example' } }), {
      ...env, ALLOWED_ORIGINS: 'https://greenlink.example,http://localhost:5173'
    })
    assert.equal(configured.status, 204)
    assert.equal(configured.headers.get('Access-Control-Allow-Origin'), 'https://greenlink.example')
  })
})

test('validated admin request produces exactly one SendGrid request with the server-side sender and attachment', async () => {
  await withFetch(url => url.startsWith('https://firestore.googleapis.com/') ? profile() : new Response(null, { status: 202 }), async calls => {
    const response = await worker.fetch(requestFor({ ...validData(), from: { email: 'injected@example.com' } }), env)
    assert.equal(response.status, 202)
    assert.match((await response.json()).message, /accepted for delivery/)
    assert.equal(calls.length, 2)
    assert.equal(calls[1].url, 'https://api.sendgrid.com/v3/mail/send')
    assert.equal(calls[1].options.method, 'POST')
    assert.equal(calls[1].options.headers.Authorization, `Bearer ${env.SENDGRID_API_KEY}`)
    const email = JSON.parse(calls[1].options.body)
    assert.equal(email.from.email, 'sender@example.com')
    assert.deepEqual(email.personalizations, [{ to: [{ email: 'recipient@example.com' }] }])
    assert.equal(email.content[0].type, 'text/plain')
    assert.equal(email.attachments[0].type, 'text/plain')
    assert.equal(Buffer.from(email.attachments[0].content, 'base64').toString(), 'GreenLink volunteer guide')
    assert.equal(email.attachments[0].disposition, 'attachment')
  })
})

test('invalid email content, attachment data and unsafe file types are rejected before sending', async () => {
  const invalidCases = [
    { ...validData(), to: 'invalid' },
    { ...validData(), to: 'one@example.com,two@example.com' },
    { ...validData(), subject: 'Subject\r\nInjected: header' },
    { ...validData(), message: '' },
    { ...validData(), attachment: null },
    { ...validData(), attachment: { filename: '../guide.txt', content: 'dGVzdA==' } },
    { ...validData(), attachment: { filename: 'guide.exe', content: 'dGVzdA==' } },
    { ...validData(), attachment: { filename: 'guide.txt', content: 'not-base64!' } },
    { ...validData(), attachment: { filename: 'guide.txt', content: 'dGVzdB==' } },
    { ...validData(), attachment: { filename: 'guide.pdf', content: 'dGVzdA==' } }
  ]
  await withFetch(() => profile(), async calls => {
    for (const data of invalidCases) {
      const response = await worker.fetch(requestFor(data), env)
      assert.equal(response.status, 400, JSON.stringify(data))
    }
    assert.equal(calls.length, invalidCases.length)
    assert.ok(calls.every(call => call.url.startsWith('https://firestore.googleapis.com/')))
  })
})

test('the file limit is based on decoded bytes, including the exact boundary', async () => {
  await withFetch(url => url.startsWith('https://firestore.googleapis.com/') ? profile() : new Response(null, { status: 202 }), async () => {
    const atLimit = { ...validData(), attachment: { filename: 'guide.txt', content: Buffer.alloc(256 * 1024, 65).toString('base64') } }
    assert.equal((await worker.fetch(requestFor(atLimit), env)).status, 202)
    const overLimit = { ...validData(), attachment: { filename: 'guide.txt', content: Buffer.alloc(256 * 1024 + 1, 65).toString('base64') } }
    assert.equal((await worker.fetch(requestFor(overLimit), env)).status, 413)
  })
})

test('large request bodies, malformed JSON and incorrect content types do not send', async () => {
  await withFetch(() => profile(), async calls => {
    assert.equal((await worker.fetch(requestFor('x'.repeat(384 * 1024 + 1)), env)).status, 413)
    assert.equal((await worker.fetch(requestFor('{bad json'), env)).status, 400)
    assert.equal((await worker.fetch(requestFor('[]'), env)).status, 400)
    assert.equal((await worker.fetch(requestFor(validData(), { headers: { 'Content-Type': 'text/plain' } }), env)).status, 415)
    assert.ok(calls.every(call => call.url.startsWith('https://firestore.googleapis.com/')))
  })
})

test('provider rejection and an uncertain delivery result do not leak credentials or trigger retries', async () => {
  for (const throwOnSend of [false, true]) {
    await withFetch(url => {
      if (url.startsWith('https://firestore.googleapis.com/')) return profile()
      if (throwOnSend) throw new Error(`Simulated upstream failure containing ${env.SENDGRID_API_KEY}`)
      return Response.json({ errors: [{ message: env.SENDGRID_API_KEY }] }, { status: 403 })
    }, async calls => {
      const response = await worker.fetch(requestFor(), env)
      assert.equal(response.status, 502)
      const body = await response.text()
      assert.ok(!body.includes(env.SENDGRID_API_KEY))
      assert.equal(calls.length, 2)
      assert.match(body, throwOnSend ? /could not be confirmed/ : /status 403/)
    })
  }
})

test('missing backend credentials fail without sending', async () => {
  await withFetch(() => profile(), async calls => {
    const response = await worker.fetch(requestFor(), {})
    assert.equal(response.status, 500)
    assert.equal(calls.length, 1)
  })
})

test('outbound requests work when the runtime rejects unsupported redirect modes', async () => {
  await withFetch((url, options) => {
    if (!['follow', 'manual'].includes(options.redirect)) {
      throw new TypeError('Invalid redirect value, must be one of follow or manual')
    }
    return url.startsWith('https://firestore.googleapis.com/') ? profile() : new Response(null, { status: 202 })
  }, async calls => {
    const response = await worker.fetch(requestFor(), env)
    assert.equal(response.status, 202)
    assert.equal(calls.length, 2)
  })
})

test('an upstream redirect is rejected without forwarding credentials to its destination', async () => {
  for (const redirectDuringSend of [false, true]) {
    await withFetch((url, options) => {
      // Simulate a runtime that would follow Location if explicitly allowed to do so.
      if (url.startsWith('https://firestore.googleapis.com/') && redirectDuringSend) return profile()
      if (options.redirect === 'follow') throw new Error('Credentials would follow the redirect')
      return new Response(null, { status: 302, headers: { Location: 'https://other.example' } })
    }, async calls => {
      const response = await worker.fetch(requestFor(), env)
      assert.equal(response.status, redirectDuringSend ? 502 : 503)
      assert.equal(calls.length, redirectDuringSend ? 2 : 1)
      assert.ok(calls.every(call => call.url !== 'https://other.example'))
      assert.ok(!(await response.text()).includes(env.SENDGRID_API_KEY))
    })
  }
})
