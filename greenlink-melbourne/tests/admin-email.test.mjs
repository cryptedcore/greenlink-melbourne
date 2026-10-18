import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import vm from 'node:vm'

const require = createRequire(new URL('../package.json', import.meta.url))
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc')
const { ref, nextTick } = require('vue')
const importSource = async url => {
  const source = await readFile(url, 'utf8')
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
}
const { sendAdminEmail, EMAIL_API_URL } = await importSource(new URL('../src/services/emailService.js', import.meta.url))
const { default: worker } = await importSource(new URL('../cloudflare/email/worker.js', import.meta.url))
const token = ['header', Buffer.from(JSON.stringify({ sub: 'admin-test' })).toString('base64url'), 'signature'].join('.')
const user = { uid: 'admin-test', getIdToken: async () => token }
const draft = overrides => ({
  user, to: ' recipient@example.com ', subject: ' Volunteer information ', message: ' Please read the attachment. ',
  file: new File(['GreenLink volunteer guide 志愿者'], 'guide.txt', { type: 'text/plain' }),
  ...overrides
})
const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
async function withFetch(handler, run) {
  const previous = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return handler(url, options)
  }
  try { await run(calls) } finally { globalThis.fetch = previous }
}

test('client sends the Firebase token and exact attachment bytes to the public Worker endpoint', async () => {
  await withFetch(() => Response.json({ message: 'Email accepted for delivery.' }, { status: 202 }), async calls => {
    assert.match((await sendAdminEmail(draft())).message, /accepted/)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, EMAIL_API_URL)
    assert.equal(calls[0].options.headers.Authorization, `Bearer ${token}`)
    assert.equal(calls[0].options.credentials, 'omit')
    const payload = JSON.parse(calls[0].options.body)
    assert.equal(payload.to, 'recipient@example.com')
    assert.equal(payload.subject, 'Volunteer information')
    assert.equal(Buffer.from(payload.attachment.content, 'base64').toString(), 'GreenLink volunteer guide 志愿者')
    assert.deepEqual(Object.keys(payload).sort(), ['attachment', 'message', 'subject', 'to'])
  })
})

test('invalid drafts are rejected without making a network request', async () => {
  const invalid = [
    { user: null }, { to: '' }, { to: 'first@example.com,second@example.com' }, { subject: 'Injected\r\nHeader' },
    { message: '' }, { file: null }, { file: new File([], 'empty.txt') },
    { file: new File(['x'], 'program.exe') }, { file: new File(['x'], '../guide.txt') },
    { file: new File(['x'], 'fake.pdf') }, { file: new File([new Uint8Array(256 * 1024 + 1)], 'large.txt') }
  ]
  await withFetch(() => { throw new Error('Must not send') }, async calls => {
    for (const changes of invalid) await assert.rejects(sendAdminEmail(draft(changes)))
    assert.equal(calls.length, 0)
  })
})

test('an account change while obtaining a token prevents sending', async () => {
  const pendingToken = deferred()
  let current = true
  await withFetch(() => { throw new Error('Must not send') }, async calls => {
    const pending = sendAdminEmail(draft({ user: { uid: 'admin-test', getIdToken: () => pendingToken.promise }, isSessionCurrent: () => current }))
    current = false
    pendingToken.resolve(token)
    await assert.rejects(pending, /account changed/)
    assert.equal(calls.length, 0)
  })
})

test('backend denial, network uncertainty and an unexpected success status are not reported as email acceptance', async () => {
  const cases = [
    { handler: () => Response.json({ error: 'Administrator access is required.' }, { status: 403 }), expected: /Administrator/ },
    { handler: () => { throw new Error('Network failed') }, expected: /could not be confirmed/ },
    { handler: () => Response.json({ message: 'API is running.' }), expected: /unexpected response/ }
  ]
  for (const item of cases) {
    await withFetch(item.handler, async calls => {
      await assert.rejects(sendAdminEmail(draft()), item.expected)
      assert.equal(calls.length, 1)
    })
  }
})

test('client and Worker agree on the complete request format; ordinary users cannot reach SendGrid', async () => {
  for (const role of ['admin', 'user']) {
    let mailPayload
    await withFetch((url, options) => {
      if (url === EMAIL_API_URL) {
        return worker.fetch(new Request(url, { ...options, headers: { ...options.headers, Origin: 'http://localhost:5173' } }), {
          SENDGRID_API_KEY: 'test-mail-credential', SENDGRID_FROM_EMAIL: 'sender@example.com'
        })
      }
      if (url.startsWith('https://firestore.googleapis.com/')) return Response.json({ fields: { role: { stringValue: role } } })
      if (url === 'https://api.sendgrid.com/v3/mail/send') {
        mailPayload = JSON.parse(options.body)
        return new Response(null, { status: 202 })
      }
      throw new Error('Unexpected external URL')
    }, async () => {
      if (role === 'admin') {
        assert.match((await sendAdminEmail(draft())).message, /accepted for delivery/)
        assert.equal(mailPayload.from.email, 'sender@example.com')
        assert.equal(mailPayload.attachments[0].filename, 'guide.txt')
      } else {
        await assert.rejects(sendAdminEmail(draft()), /Administrator/)
        assert.equal(mailPayload, undefined)
      }
    })
  }
})

const componentSource = await readFile(new URL('../src/components/AdminEmailForm.vue', import.meta.url), 'utf8')
const parsed = parse(componentSource)
assert.equal(parsed.errors.length, 0)
const script = compileScript(parsed.descriptor, { id: 'admin-email-test', genDefaultAs: 'component' })
const template = compileTemplate({ source: parsed.descriptor.template.content, filename: 'AdminEmailForm.vue', id: 'admin-email-test', compilerOptions: { bindingMetadata: script.bindings } })
assert.deepEqual(template.errors, [])

function setupComponent(send, ready = Promise.resolve()) {
  let unmount
  const auth = { currentUser: user, authStateReady: () => ready }
  const component = vm.runInNewContext(script.content.replace(/^import .*\n/gm, '') + '\ncomponent', {
    ref, nextTick, onUnmounted: callback => { unmount = callback }, auth, sendAdminEmail: send, console
  })
  const state = component.setup({}, { expose() {} })
  state.recipient.value = 'recipient@example.com'
  state.emailMessage.value = 'Please see the attachment.'
  state.attachment.value = new File(['guide'], 'guide.txt')
  state.attachmentInput.value = { value: 'guide.txt' }
  return { state, auth, unmount: () => unmount() }
}

test('form blocks duplicate submissions, captures the submitted draft, and clears fields only after acceptance', async () => {
  const pending = deferred()
  const calls = []
  const { state } = setupComponent(options => { calls.push(options); return pending.promise })
  const first = state.submitEmail()
  await state.submitEmail()
  await Promise.resolve()
  assert.equal(calls.length, 1)
  assert.equal(state.isSending.value, true)
  assert.equal(state.recipient.value, 'recipient@example.com')
  state.recipient.value = 'changed@example.com'
  assert.equal(calls[0].to, 'recipient@example.com')
  pending.resolve({ message: 'Email accepted for delivery.' })
  await first
  assert.equal(state.isSending.value, false)
  assert.equal(state.recipient.value, '')
  assert.equal(state.emailMessage.value, '')
  assert.equal(state.attachment.value, null)
  assert.equal(state.attachmentInput.value.value, '')
  assert.match(state.successMessage.value, /^To recipient@example.com:/)
})

test('form preserves a failed draft, shows the error, and does not show a false success', async () => {
  const { state } = setupComponent(async () => { throw new Error('Administrator access is required.') })
  await state.submitEmail()
  assert.equal(state.recipient.value, 'recipient@example.com')
  assert.equal(state.emailMessage.value, 'Please see the attachment.')
  assert.equal(state.attachment.value.name, 'guide.txt')
  assert.equal(state.errorMessage.value, 'Administrator access is required.')
  assert.equal(state.successMessage.value, '')
  assert.equal(state.isSending.value, false)
})

test('leaving the page before sign-in is ready cannot start a send', async () => {
  const ready = deferred()
  let sends = 0
  const { state, unmount } = setupComponent(async () => { sends++; return { message: 'accepted' } }, ready.promise)
  const pending = state.submitEmail()
  unmount()
  ready.resolve()
  await pending
  assert.equal(sends, 0)
})
