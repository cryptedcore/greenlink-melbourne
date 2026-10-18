<script setup>
import { nextTick, onUnmounted, ref } from 'vue'
import { auth } from '../firebase.js'
import { sendAdminEmail } from '../services/emailService.js'

const recipient = ref('')
const subject = ref('GreenLink volunteer information')
const emailMessage = ref('')
const attachment = ref(null)
const attachmentInput = ref(null)
const feedback = ref(null)
const errorMessage = ref('')
const successMessage = ref('')
const isSending = ref(false)
let disposed = false

const clearFeedback = () => {
  errorMessage.value = ''
  successMessage.value = ''
}

const chooseAttachment = (event) => {
  clearFeedback()
  attachment.value = event.target.files?.[0] ?? null
}

const submitEmail = async () => {
  if (isSending.value) return
  clearFeedback()
  // Capture the draft so an in-flight request always uses the submitted values.
  const draft = {
    to: recipient.value,
    subject: subject.value,
    message: emailMessage.value,
    file: attachment.value
  }
  isSending.value = true
  try {
    await auth.authStateReady()
    if (disposed) return
    const user = auth.currentUser
    const result = await sendAdminEmail({
      ...draft,
      user,
      isSessionCurrent: () => !disposed && auth.currentUser?.uid === user?.uid
    })
    if (disposed || auth.currentUser?.uid !== user?.uid) return
    recipient.value = ''
    subject.value = 'GreenLink volunteer information'
    emailMessage.value = ''
    attachment.value = null
    if (attachmentInput.value) attachmentInput.value.value = ''
    successMessage.value = `To ${draft.to.trim()}: ${result.message}`
  } catch (error) {
    if (!disposed) errorMessage.value = error.message || 'Unable to send the email.'
  } finally {
    if (!disposed) {
      isSending.value = false
      await nextTick()
      if (!disposed) feedback.value?.focus()
    }
  }
}

onUnmounted(() => { disposed = true })
</script>

<template>
  <section class="form-panel email-panel" aria-labelledby="admin-email-heading">
    <h3 id="admin-email-heading">Send an email</h3>
    <p>Send volunteer information with a document attached.</p>

    <form @submit.prevent="submitEmail" @input="clearFeedback" :aria-busy="isSending" novalidate>
      <fieldset class="email-fields" :disabled="isSending" aria-labelledby="admin-email-heading">
        <div class="form-group">
          <label for="admin-email-recipient">Recipient email</label>
          <input id="admin-email-recipient" v-model="recipient" type="email" autocomplete="off" maxlength="254" required />
        </div>
        <div class="form-group">
          <label for="admin-email-subject">Subject</label>
          <input id="admin-email-subject" v-model="subject" type="text" maxlength="150" required />
        </div>
        <div class="form-group">
          <label for="admin-email-message">Message</label>
          <textarea id="admin-email-message" v-model="emailMessage" rows="7" maxlength="5000" required></textarea>
        </div>
        <div class="form-group">
          <label for="admin-email-attachment">Attachment</label>
          <input
            id="admin-email-attachment"
            ref="attachmentInput"
            type="file"
            accept=".pdf,.csv,.txt"
            aria-describedby="admin-email-file-help"
            required
            @change="chooseAttachment"
          />
          <p id="admin-email-file-help" class="file-help">Choose one PDF, CSV or TXT file, up to 256 KB.</p>
        </div>
        <button class="primary-button" type="submit">
          {{ isSending ? 'Sending…' : 'Send email with attachment' }}
        </button>
      </fieldset>
    </form>

    <p v-if="isSending" role="status">Sending your email. Please wait…</p>
    <p v-if="errorMessage" ref="feedback" class="error-message email-feedback" role="alert" tabindex="-1">{{ errorMessage }}</p>
    <p v-else-if="successMessage" ref="feedback" class="success-message" role="status" tabindex="-1">{{ successMessage }}</p>
  </section>
</template>

<style scoped>
.email-panel { max-width: none; margin-top: 2rem; }
.email-panel h3 { margin-top: 0; }
.email-panel form { max-width: 44rem; }
.email-fields { display: grid; gap: 20px; min-width: 0; border: 0; padding: 0; margin: 0; }
textarea { width: 100%; padding: 11px 12px; border: 1px solid #aebdb3; border-radius: 7px; font: inherit; color: #18392b; background: white; resize: vertical; }
input:focus-visible, textarea:focus-visible, button:focus-visible { outline: 3px solid #174c38; outline-offset: 2px; }
.primary-button:disabled, fieldset:disabled .primary-button { opacity: 0.65; cursor: wait; }
.file-help { margin: 0; line-height: 1.5; }
.email-feedback { margin-top: 1rem; }
</style>
