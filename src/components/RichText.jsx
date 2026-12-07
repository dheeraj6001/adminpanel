// A small HTML editor (bold / italic / underline / super / subscript / lists) for
// question, option, solution and passage text, which the backend stores as HTML.
import { useEffect, useLayoutEffect, useRef } from 'react'

import { cx } from './ui'

const TOOLS = [
  ['bold', 'B', 'font-extrabold'],
  ['italic', 'I', 'italic'],
  ['underline', 'U', 'underline'],
  ['superscript', 'x²', ''],
  ['subscript', 'x₂', ''],
  ['insertUnorderedList', '•', ''],
]

/**
 * value: HTML. onChange(html). The editor is uncontrolled while typing; pass a new `resetKey`
 * to load a different value (eg. after the question has been fetched).
 */
export default function RichText({ value = '', onChange, placeholder, minRows = 3, className, resetKey, compact = false }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value || ''
    // Only when a new value is loaded from outside, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  const emit = () => onChange?.(ref.current?.innerHTML === '<br>' ? '' : ref.current?.innerHTML || '')
  return (
    <div className={cx('overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10', className)}>
      {!compact && (
        <div className="flex gap-1 border-b border-line bg-page/60 px-2 py-1.5 text-sm text-ink-2">
          {TOOLS.map(([cmd, label, cls]) => (
            <button
              key={cmd}
              type="button"
              title={cmd}
              onMouseDown={(e) => {
                e.preventDefault()
                document.execCommand(cmd)
                emit()
              }}
              className={cx('grid h-7 min-w-7 place-items-center rounded-md px-1 hover:bg-white hover:text-ink', cls)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
        style={{ minHeight: `${minRows * 1.5 + 1.5}rem` }}
        className="prose-sm block w-full p-3 text-sm outline-none empty:before:text-ink-2/60 empty:before:content-[attr(data-placeholder)] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
      />
    </div>
  )
}

// MathJax is loaded once, on demand, the first time some rendered HTML contains TeX.
let mathjax
function loadMathJax() {
  if (!mathjax) {
    window.MathJax = {
      tex: { inlineMath: [['\\(', '\\)'], ['$', '$']], displayMath: [['\\[', '\\]'], ['$$', '$$']] },
      options: { skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre'] },
      startup: { typeset: false },
    }
    mathjax = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-mml-chtml.js'
      s.async = true
      s.onload = () => window.MathJax.startup.promise.then(resolve)
      s.onerror = () => { mathjax = null; reject() }
      document.head.appendChild(s)
    })
  }
  return mathjax
}
const hasMath = (html) => /\\\(|\\\[|\$/.test(html || '')

/** Renders stored question/passage HTML (typesetting any TeX). The HTML comes from this institute's own question bank. */
export function Html({ html, className, as: Tag = 'div' }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !hasMath(html)) return
    loadMathJax()
      .then(() => window.MathJax.typesetPromise([el]))
      .catch(() => {})
  }, [html])
  return (
    <Tag
      ref={ref}
      className={cx('[&_img]:inline [&_img]:max-h-40 [&_p]:my-0 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5', className)}
      dangerouslySetInnerHTML={{ __html: html || '' }}
    />
  )
}
