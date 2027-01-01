import { LanguageToggle } from '../components/LanguageToggle'
import { UiText, useI18n } from '../context/I18nContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, MessageSquare, Moon, Send, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { SecurityCheck } from '../components/SecurityCheck'
import { Seo } from '../components/Seo'
import { Button, Field, Notice, inputClass } from '../components/ui'
import { useTheme } from '../context/ThemeContext'
import { CONTACT_EMAILS } from '../config/site'
import { api } from '../api'

export function Contact() {
  const { tr: translateStaticUi } = useI18n()
  const { dark, toggle } = useTheme()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [category, setCategory] = useState('general')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [securityCheck, setSecurityCheck] = useState({ token: '', answer: '' })
  const [captchaRefresh, setCaptchaRefresh] = useState(0)

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setSuccessMessage('')

    try {
      const data = await api('/support/contact', {
        method: 'POST',
        body: {
          name,
          email,
          category,
          subject,
          message,
          securityCheckToken: securityCheck.token,
          securityCheckAnswer: securityCheck.answer,
        },
      })
      setSuccessMessage(data.message || 'Your inquiry has been submitted successfully.')
      setName('')
      setEmail('')
      setSubject('')
      setMessage('')
      setCaptchaRefresh((n) => n + 1)
    } catch (err) {
      setError(err.message || 'Submission error. Please try again or email us directly.')
      if (
        err?.status !== 400 ||
        err?.data?.code === 'INVALID_SECURITY_CHECK' ||
        err?.data?.code === 'SECURITY_CHECK_REQUIRED'
      ) {
        setCaptchaRefresh((n) => n + 1)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-sand text-ink transition-colors duration-300 dark:bg-[#0d1710] dark:text-sand">
      <Seo
        title="Contact & Advisory Support Desk | Business Craft Guide"
        description="Reach the Business Craft Guide operations and advisory support team for help with roadmaps, mentors, or platform inquiries."
        path="/contact"
      />

      <header className="border-b border-line/60 bg-sand/90 backdrop-blur-md dark:border-white/10 dark:bg-[#0d1710]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Logo size={32} />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <LanguageToggle />
            <button
              onClick={toggle}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-full border border-line bg-paper p-2 text-ink/70 transition hover:border-pine dark:border-white/15 dark:bg-white/10 dark:text-sand/70"
            >
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-pine transition hover:text-moss dark:text-moss dark:hover:text-green-300"
            >
              <ArrowLeft size={14} />
              <UiText text="Back" />
              <span className="hidden min-[400px]:inline"> <UiText text={"to Platform"} /></span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="grid gap-8 lg:grid-cols-5">
          {/* Info Card */}
          <div className="space-y-6 lg:col-span-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brass-ink dark:text-yellow-400">
                <MessageSquare size={16} /> <UiText text={"Operations Support"} /> </div>
              <h1 className="mt-2 font-serif text-3xl font-bold text-pine dark:text-green-100"><UiText text={"Get in Touch"} /></h1>
              <p className="mt-2 text-xs text-ink/65 dark:text-sand/60 leading-relaxed"> <UiText text={"Have questions regarding custom roadmaps, mentor applications, payment receipts, or institutional partnerships? Submit an inquiry and our team will follow up."} /> </p>
            </div>

            <div className="space-y-4 rounded-3xl border border-line bg-paper p-6 dark:border-white/10 dark:bg-white/5 text-xs">
              <div>
                <span className="font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/40"> <UiText text={"Office Headquarters"} /> </span>
                <p className="mt-1 font-serif text-sm font-bold text-ink dark:text-sand"> <UiText text={"National Incubation Center / SME Hub"} /> </p>
                <p className="text-ink/60 dark:text-sand/60"><UiText text={"Islamabad, Pakistan"} /></p>
              </div>

              <div className="border-t border-line/60 pt-3 dark:border-white/10">
                <span className="font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/40"> <UiText text={"Direct Emails"} /> </span>
                <p className="mt-1 font-mono text-ink/80 dark:text-sand/80">{CONTACT_EMAILS.support}</p>
                <p className="font-mono text-ink/80 dark:text-sand/80">{CONTACT_EMAILS.mentors}</p>
              </div>

              <div className="border-t border-line/60 pt-3 dark:border-white/10">
                <span className="font-semibold uppercase tracking-wider text-ink/50 dark:text-sand/40"> <UiText text={"Response SLA"} /> </span>
                <p className="mt-1 text-ink/70 dark:text-sand/70"> <UiText text={"General inquiries: 24–48 business hours."} /> <br /> <UiText text={"Urgent booking support: Same-day priority review."} /> </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-3">
            <div className="rounded-3xl border border-line bg-paper p-6 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-8">
              <h2 className="font-serif text-xl font-bold text-pine dark:text-sand"><UiText text={"Submit an Inquiry"} /></h2>
              <p className="mt-1 text-xs text-ink/60 dark:text-sand/50"> <UiText text={"All fields marked with an asterisk are required."} /> </p>

              {successMessage ? (
                <div className="mt-6 rounded-2xl border border-moss/30 bg-moss/10 p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-moss/20 text-moss">
                    <CheckCircle2 size={24} />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-pine dark:text-green-200"><UiText text={"Message Dispatched"} /></h3>
                  <p className="text-xs text-ink/70 dark:text-sand/70">{successMessage}</p>
                  <Button size="sm" variant="secondary" onClick={() => setSuccessMessage('')}> <UiText text={"Send Another Message"} /> </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  {error && <Notice>{error}</Notice>}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Your Name *" htmlFor="contact-name">
                      <input
                        id="contact-name"
                        type="text"
                        className={inputClass}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={translateStaticUi("e.g. Hassan Raza")}
                        required
                      />
                    </Field>

                    <Field label="Email Address *" htmlFor="contact-email">
                      <input
                        id="contact-email"
                        type="email"
                        className={inputClass}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        required
                      />
                    </Field>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Inquiry Category" htmlFor="contact-category">
                      <select
                        id="contact-category"
                        className={inputClass}
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        <option value="general"><UiText text={"General Platform Question"} /></option>
                        <option value="technical"><UiText text={"Technical / Bug Report"} /></option>
                        <option value="billing"><UiText text={"Billing & JazzCash Refunds"} /></option>
                        <option value="mentor"><UiText text={"Mentor Onboarding Application"} /></option>
                        <option value="compliance"><UiText text={"Compliance Deadlines & Data"} /></option>
                      </select>
                    </Field>

                    <Field label="Subject *" htmlFor="contact-subject">
                      <input
                        id="contact-subject"
                        type="text"
                        className={inputClass}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder={translateStaticUi("Brief summary of inquiry")}
                        required
                      />
                    </Field>
                  </div>

                  <Field label="Detailed Message *" hint="Minimum 10 characters" htmlFor="contact-message">
                    <textarea
                      id="contact-message"
                      rows={5}
                      className={inputClass}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={translateStaticUi("Describe your question or requirements in detail...")}
                      required
                    />
                  </Field>

                  <SecurityCheck onChange={setSecurityCheck} refreshTrigger={captchaRefresh} disabled={submitting} />

                  <div className="pt-2">
                    <Button type="submit" disabled={submitting} className="w-full justify-center">
                      <Send size={14} /> {submitting ? <UiText text={"Transmitting Message..."} /> : <UiText text={"Submit Support Ticket"} />}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
