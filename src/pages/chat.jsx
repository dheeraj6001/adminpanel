// Live chat with students (and platform support). Backend: liveChatController.py (/api/admin/livechat)
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { request } from '../api/client'
import { useLiveTree } from '../api/useLiveTree'
import { Avatar, Badge, Button, Card, EmptyState, Input, Notice, PageHeader, cx } from '../components/ui'
import { accessText } from '../lib/format'

const API = '/api/admin/livechat/'
const LABEL = { admin: 'You', student: 'Student', super: 'psofts Support' }
const when = (ms) => {
  if (!ms) return ''
  const d = new Date(ms)
  return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function Thread({ thread, entry, onBack }) {
  const { tree, error } = useLiveTree(`${API}threads/${thread}/stream`)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sendError, setSendError] = useState('')
  const end = useRef(null)
  const messages = Object.entries(tree || {}).map(([k, m]) => ({ k, ...m })).sort((a, b) => (a.at || 0) - (b.at || 0))
  const count = messages.length
  const unread = entry?.unread || 0

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [count])
  // Opening a chat (or a new message arriving while open) marks it read.
  useEffect(() => {
    if (unread) request(`${API}threads/${thread}/read`, { method: 'POST' }).catch(() => {})
  }, [thread, unread, count])

  async function send(e) {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    setBusy(true)
    setSendError('')
    try {
      await request(`${API}threads/${thread}/messages`, { method: 'POST', body: { text: t } })
      setText('')
    } catch (err) {
      setSendError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padded={false} className="flex h-[70vh] flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button type="button" onClick={onBack} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-page lg:hidden" aria-label="Back to chats"><ArrowLeft className="size-4" /></button>
        <Avatar name={entry?.title || 'Chat'} size="sm" />
        <b className="text-sm">{entry?.title || (thread === 'support' ? 'Platform Support' : 'Student')}</b>
        {thread === 'support' && <Badge tone="purple">psofts</Badge>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {error && <Notice tone="error">{accessText(error, 'this chat')}</Notice>}
        {!messages.length && !error && <p className="py-10 text-center text-sm text-ink-2">No messages yet. Say hello!</p>}
        {messages.map((m) => {
          const me = m.sender === 'admin'
          return (
            <div key={m.k} className={cx('flex', me && 'justify-end')}>
              <div className={cx('max-w-[75%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line', me ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm bg-page')}>
                {m.text}
                <div className={cx('mt-0.5 text-[10px]', me ? 'text-white/70' : 'text-ink-2')}>{me ? 'You' : m.name || LABEL[m.sender] || ''} · {when(m.at)}</div>
              </div>
            </div>
          )
        })}
        <div ref={end} />
      </div>
      {sendError && <Notice tone="error" className="mx-3 mb-2">{sendError}</Notice>}
      <form className="flex gap-2 border-t border-line p-3" onSubmit={send}>
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Type a message…" />
        <Button icon={Send} type="submit" disabled={busy || !text.trim()}>Send</Button>
      </form>
    </Card>
  )
}

export default function ChatPage() {
  const { tree, error, live } = useLiveTree(`${API}stream`)
  const [open, setOpen] = useState(null)
  const rows = Object.entries(tree || {}).map(([id, e]) => ({ id, ...e }))
  if (!rows.some((r) => r.id === 'support')) rows.push({ id: 'support', kind: 'support', title: 'Platform Support' })
  rows.sort((a, b) => (b.last_at || 0) - (a.last_at || 0))
  const entry = rows.find((r) => r.id === open)

  return (
    <>
      <PageHeader preview={false} title="Live chat" subtitle="Chat with your students, and with psofts support." actions={<Badge tone={live ? 'green' : 'gray'} dot>{live ? 'Live' : error ? 'Offline' : 'Connecting…'}</Badge>} />
      {error ? (
        <EmptyState icon={MessageCircle} title="Live chat isn't available" text={error.status === 403 ? 'Live chat is not switched on for your institute, or your login has no access to it.' : error.message} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <Card padded={false} className={cx('overflow-hidden', open && 'hidden lg:block')}>
            <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpen(r.id)} className={cx('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-page', open === r.id && 'bg-brand-soft/50')}>
                    <Avatar name={r.title || 'Student'} />
                    <span className="grid min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2"><b className="truncate text-sm">{r.title || 'Student'}</b><span className="shrink-0 text-[11px] text-ink-2">{when(r.last_at)}</span></span>
                      <span className="truncate text-xs text-ink-2">{r.last_message ? `${r.last_sender === 'admin' ? 'You: ' : ''}${r.last_message}` : r.kind === 'support' ? 'Ask psofts support anything' : 'No messages yet'}</span>
                    </span>
                    {r.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">{r.unread}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <div className={cx('min-w-0', !open && 'hidden lg:block')}>
            {open ? <Thread key={open} thread={open} entry={entry} onBack={() => setOpen(null)} /> : <Card className="grid h-[70vh] place-items-center text-sm text-ink-2">Choose a chat on the left.</Card>}
          </div>
        </div>
      )}
    </>
  )
}
