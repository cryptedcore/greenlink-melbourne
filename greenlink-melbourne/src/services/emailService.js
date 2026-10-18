// This is a public endpoint. The SendGrid credential stays in the Worker.
export const EMAIL_API_URL = 'https://greenlink-email-api.yuukiasuna020227.workers.dev/send-email'
export const MAX_ATTACHMENT_BYTES = 256 * 1024
const EMAIL_PATTERN = /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/

export async function sendAdminEmail({ user, to, subject, message, file, isSessionCurrent = () => true }) {
  const recipient = to.trim()
  const emailSubject = subject.trim()
  const emailMessage = message.trim()
  if (!user) throw new Error('Please log in with your administrator account.')
  if (!EMAIL_PATTERN.test(recipient) || recipient.length > 254) {
    throw new Error('Enter a valid recipient email address.')
  }
  if (!emailSubject || emailSubject.length > 150 || /[\r\n]/.test(emailSubject)) {
    throw new Error('Enter a subject of 1 to 150 characters on one line.')
  }
  if (!emailMessage || emailMessage.length > 5000) {
    throw new Error('Enter a message of 1 to 5000 characters.')
  }
  if (!file) throw new Error('Choose one PDF, CSV or TXT attachment.')
  const filename = file.name.trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(pdf|csv|txt)$/i.test(filename)) {
    throw new Error('Use a PDF, CSV or TXT filename containing only letters, numbers, spaces, dots, underscores or hyphens.')
  }
  // The server also checks the filename and decoded file size.
  if (filename.length > 120) throw new Error('Use a filename of 120 characters or fewer.')
  if (!file.size) throw new Error('The attachment cannot be empty.')
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error('The attachment must be 256 KB or smaller.')

  let bytes
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new Error('Unable to read the attachment. Please choose the file again.')
  }
  if (bytes.length > MAX_ATTACHMENT_BYTES) throw new Error('The attachment must be 256 KB or smaller.')
  if (filename.toLowerCase().endsWith('.pdf') && new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
    throw new Error('Choose a valid PDF file.')
  }
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const content = btoa(binary)

  let token
  try {
    // Firebase refreshes an expired token when necessary.
    token = await user.getIdToken()
  } catch {
    throw new Error('Unable to verify your login. Please check your connection or log in again.')
  }
  if (!isSessionCurrent()) throw new Error('Your signed-in account changed. Please log in again before sending.')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 35000)
  try {
    let response
    try {
      response = await fetch(EMAIL_API_URL, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ to: recipient, subject: emailSubject, message: emailMessage, attachment: { filename, content } }),
        signal: controller.signal
      })
    } catch {
      throw new Error('Delivery could not be confirmed. Check your inbox or SendGrid Activity before trying again, and check your connection.')
    }
    const data = await response.json().catch(() => ({}))
    if (response.status === 202) {
      return { message: typeof data?.message === 'string' ? data.message : 'Email accepted for delivery. Check the recipient inbox and spam folder.' }
    }
    if (typeof data?.error === 'string') throw new Error(data.error)
    throw new Error(`The email service returned an unexpected response (status ${response.status}).`)
  } finally {
    clearTimeout(timeout)
  }
}
