// Cloudflare Worker for GreenLink Melbourne.
// SendGrid credentials are read from the Worker's settings, never from Vue.
const PROJECT_ID = 'greenlink-melbourne-a3-92680'
const LOCAL_ORIGINS = 'http://localhost:5173,http://127.0.0.1:5173'
const MAX_FILE_BYTES = 256 * 1024
const MAX_BODY_BYTES = 384 * 1024
const EMAIL_PATTERN = /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/
const FILE_TYPES = { pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain' }

function fail(status, message) {
  const error = new Error(message)
  error.status = status
  throw error
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    // Workers supports 'manual', but not the Fetch standard's 'error' mode.
    const response = await fetch(url, { ...options, signal: controller.signal, redirect: 'manual' })
    // Never forward the Firebase token or SendGrid key to a redirect destination.
    if (response.status >= 300 && response.status < 400) {
      throw new Error('Unexpected upstream redirect')
    }
    return response
  } finally {
    clearTimeout(timeout)
  }
}

async function requireAdmin(request) {
  const match = /^Bearer (\S+)$/i.exec(request.headers.get('Authorization') || '')
  if (!match || match[1].length > 16000) fail(401, 'Please log in as an administrator.')
  const token = match[1]
  let userId

  // Decoding only selects the profile path. It does NOT authenticate the token.
  // Firestore verifies the signed token and applies your existing Security Rules.
  try {
    const parts = token.split('.')
    if (parts.length !== 3) throw new Error('Invalid token format')
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    userId = JSON.parse(atob(payload)).sub
    if (typeof userId !== 'string' || !userId || userId.length > 128 || userId.includes('/')) {
      throw new Error('Invalid user ID')
    }
  } catch {
    fail(401, 'Please log in again.')
  }

  let response
  try {
    response = await fetchWithTimeout(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(userId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
  } catch {
    fail(503, 'Unable to check administrator access. Please try again later.')
  }

  if (response.status === 401) fail(401, 'Your login has expired. Please log in again.')
  if (response.status === 403 || response.status === 404) {
    fail(403, 'Administrator access is required.')
  }
  if (!response.ok) fail(503, 'Unable to check administrator access. Please try again later.')
  const profile = await response.json()
  if (profile.fields?.role?.stringValue !== 'admin') {
    fail(403, 'Administrator access is required.')
  }
}

async function readJson(request) {
  const contentType = request.headers.get('Content-Type') || ''
  if (contentType.split(';')[0].trim().toLowerCase() !== 'application/json') {
    fail(415, 'Send the request as application/json.')
  }
  if (!request.body) fail(400, 'The email request is empty.')
  const reader = request.body.getReader()
  const chunks = []
  let size = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel()
      fail(413, 'The request is too large. Use an attachment of 256 KB or smaller.')
    }
    chunks.push(value)
  }

  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid data')
    return data
  } catch {
    fail(400, 'The request must contain a valid JSON object.')
  }
}

function validateEmail(data) {
  const to = typeof data.to === 'string' ? data.to.trim() : ''
  const subject = typeof data.subject === 'string' ? data.subject.trim() : ''
  const message = typeof data.message === 'string' ? data.message.trim() : ''
  if (!EMAIL_PATTERN.test(to) || to.length > 254) fail(400, 'Enter a valid recipient email.')
  if (!subject || subject.length > 150 || /[\r\n]/.test(subject)) {
    fail(400, 'Enter a subject of 1 to 150 characters on one line.')
  }
  if (!message || message.length > 5000) fail(400, 'Enter a message of 1 to 5000 characters.')

  const file = data.attachment
  if (!file || typeof file.filename !== 'string' || typeof file.content !== 'string') {
    fail(400, 'Attach one PDF, CSV or TXT file.')
  }
  const filename = file.filename.trim()
  const extension = filename.split('.').pop().toLowerCase()
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/.test(filename) || !FILE_TYPES[extension]) {
    fail(400, 'Use a PDF, CSV or TXT filename containing only letters, numbers, spaces, dots, underscores or hyphens.')
  }
  const content = file.content
  if (content.length > 4 * Math.ceil(MAX_FILE_BYTES / 3)) {
    fail(413, 'The attachment must be 256 KB or smaller.')
  }
  if (!content || content.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) {
    fail(400, 'The attachment is not valid Base64 data.')
  }
  let decoded
  try {
    decoded = atob(content)
  } catch {
    fail(400, 'The attachment is not valid Base64 data.')
  }
  if (btoa(decoded) !== content) fail(400, 'The attachment is not valid Base64 data.')
  if (!decoded.length) fail(400, 'The attachment cannot be empty.')
  if (decoded.length > MAX_FILE_BYTES) fail(413, 'The attachment must be 256 KB or smaller.')
  if (extension === 'pdf' && !decoded.startsWith('%PDF-')) fail(400, 'Choose a valid PDF file.')

  return {
    to, subject, message,
    attachment: { filename, content, type: FILE_TYPES[extension], disposition: 'attachment' }
  }
}

export default {
  async fetch(request, env = {}) {
    const origin = request.headers.get('Origin') || ''
    // Add the deployed Vue site's origin here via ALLOWED_ORIGINS when hosting it.
    const origins = (env.ALLOWED_ORIGINS || LOCAL_ORIGINS).split(',').map(value => value.trim())
    const originAllowed = origins.includes(origin) && origin !== ''
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' }
    if (originAllowed) {
      headers['Access-Control-Allow-Origin'] = origin
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
      headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
    }
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers })

    try {
      const path = new URL(request.url).pathname
      if (request.method === 'GET' && path === '/') {
        return reply({ message: 'GreenLink email API is running.' })
      }
      if (path !== '/send-email') fail(404, 'Endpoint not found.')
      if (!originAllowed) fail(403, 'This website origin is not allowed.')
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
      if (request.method !== 'POST') fail(405, 'Use POST to send an email.')

      // CORS is a browser restriction. This server-side admin check authorizes sending.
      await requireAdmin(request)
      const email = validateEmail(await readJson(request))
      const sender = typeof env.SENDGRID_FROM_EMAIL === 'string' ? env.SENDGRID_FROM_EMAIL.trim() : ''
      if (!env.SENDGRID_API_KEY || !EMAIL_PATTERN.test(sender)) {
        fail(500, 'Check SENDGRID_API_KEY and SENDGRID_FROM_EMAIL in the Worker settings.')
      }

      let response
      try {
        response = await fetchWithTimeout('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.SENDGRID_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: email.to }] }],
            from: { email: sender, name: 'GreenLink Melbourne' },
            subject: email.subject,
            content: [{ type: 'text/plain', value: email.message }],
            attachments: [email.attachment]
          })
        })
      } catch {
        fail(502, 'Delivery could not be confirmed. Check your inbox or SendGrid Activity before trying again.')
      }
      if (response.status !== 202) {
        fail(502, `SendGrid rejected the email (status ${response.status}). Check your sender verification, API key permissions and trial limits.`)
      }
      return reply({ message: 'Email accepted for delivery. Please check the recipient inbox and spam folder.' }, 202)
    } catch (error) {
      return reply({ error: error.status ? error.message : 'The email service encountered an unexpected error.' }, error.status || 500)
    }
  }
}
