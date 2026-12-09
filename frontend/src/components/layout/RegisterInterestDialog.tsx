import { useState, type FormEvent } from 'react'
import { ApiError, submitEnquiry } from '../../lib/api'
import { dataSource } from '../../lib/dataSource'
import { Button } from '../ui/Button'
import { Check } from '../ui/Icons'
import { Modal } from '../ui/Modal'

type RegisterInterestDialogProps = {
  open: boolean
  onClose: () => void
  projectId?: string
  projectName?: string
}

const inputClass =
  'h-11 w-full rounded-xl border border-white/12 bg-white/5 px-3 text-sm text-bone-50 outline-none transition-colors placeholder:text-bone-500 focus:border-brand-400'

const emptyForm = { name: '', email: '', phone: '', message: '' }

export function RegisterInterestDialog({ open, onClose, projectId, projectName }: RegisterInterestDialogProps) {
  const [form, setForm] = useState(emptyForm)
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = (field: keyof typeof emptyForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  const close = () => {
    onClose()
    if (sent) {
      setForm(emptyForm)
      setConsent(false)
      setSent(false)
      setError(null)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = form.name.trim()
    const email = form.email.trim()
    const phone = form.phone.trim()

    if (name.length < 2) {
      setError('Enter your name so the sales team knows who to call.')
      return
    }
    if (!email && !phone) {
      setError('Add an email address or a phone number.')
      return
    }
    if (!consent) {
      setError('Please accept the contact consent to continue.')
      return
    }

    setSending(true)
    setError(null)
    try {
      await submitEnquiry({
        projectId,
        name,
        email: email || undefined,
        phone: phone || undefined,
        message: form.message.trim() || undefined,
        consent: true,
        language: 'en',
        source: 'register-interest',
      })
      setSent(true)
    } catch (cause) {
      // The pilot runs on fixtures with no API to receive the lead; the form
      // still completes so the demo flow is not blocked by a missing backend.
      if (dataSource !== 'api' && !(cause instanceof ApiError)) {
        setSent(true)
      } else {
        setError(cause instanceof ApiError ? cause.message : 'We could not send your request. Please try again.')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title="Register interest" eyebrow={projectName}>
      {sent ? (
        <div className="px-6 py-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-500/15 text-brand-400">
            <Check className="h-5 w-5" />
          </span>
          <p className="mt-4 text-sm leading-6 text-bone-200">
            Thank you. Our sales team will be in touch about {projectName ?? 'this project'}.
          </p>
          <Button className="mt-6" onClick={close}>
            Close
          </Button>
        </div>
      ) : (
        <form className="space-y-4 px-6 py-5" onSubmit={handleSubmit} noValidate>
          <p className="text-sm leading-6 text-bone-300">
            Share your details and the sales team will contact you about availability, pricing and viewings.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="interest-name" className="text-xs font-medium text-bone-300">
              Name
            </label>
            <input
              id="interest-name"
              name="name"
              autoComplete="name"
              className={inputClass}
              placeholder="Your full name"
              value={form.name}
              onChange={update('name')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="interest-email" className="text-xs font-medium text-bone-300">
                Email
              </label>
              <input
                id="interest-email"
                name="email"
                type="email"
                autoComplete="email"
                className={inputClass}
                placeholder="you@example.com"
                value={form.email}
                onChange={update('email')}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="interest-phone" className="text-xs font-medium text-bone-300">
                Phone
              </label>
              <input
                id="interest-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                className={inputClass}
                placeholder="+971 50 000 0000"
                value={form.phone}
                onChange={update('phone')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="interest-message" className="text-xs font-medium text-bone-300">
              Message <span className="text-bone-500">(optional)</span>
            </label>
            <textarea
              id="interest-message"
              name="message"
              rows={3}
              className="w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-sm text-bone-50 outline-none transition-colors placeholder:text-bone-500 focus:border-brand-400"
              placeholder="Bedrooms, budget, preferred viewing time…"
              value={form.message}
              onChange={update('message')}
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs leading-5 text-bone-300">
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
            />
            <span>I agree to be contacted by the IMKAN sales team about this project.</span>
          </label>

          {error ? (
            <p role="alert" className="rounded-xl border border-brand-400/40 bg-brand-500/10 px-3 py-2 text-xs text-bone-100">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={close} disabled={sending}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? 'Sending…' : 'Submit'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
