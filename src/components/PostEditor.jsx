// Full article editor for blog posts: the same CKEditor 5 super-build (and toolbar) the
// old server-rendered blog editor used (backend/app/templates/admin/blog/editor.html).
// Images pasted or inserted in the body go to the media library, never inline base64.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { upload } from '../api/client'
import { cx } from './ui'

const CKEDITOR_URL = 'https://cdn.ckeditor.com/ckeditor5/41.4.2/super-build/ckeditor.js'
// Premium plugins in the super-build need a licence, so they are switched off.
const PREMIUM = [
  'AIAssistant', 'CKBox', 'CKFinder', 'EasyImage', 'MultiLevelList', 'RealTimeCollaborativeComments',
  'RealTimeCollaborativeTrackChanges', 'RealTimeCollaborativeRevisionHistory', 'PresenceList', 'Comments',
  'TrackChanges', 'TrackChangesData', 'RevisionHistory', 'Pagination', 'WProofreader', 'MathType',
  'SlashCommand', 'Template', 'DocumentOutline', 'FormatPainter', 'TableOfContents',
  'PasteFromOfficeEnhanced', 'CaseChange',
]
const TOOLBAR = [
  'undo', 'redo', '|', 'heading', '|', 'bold', 'italic', 'underline', 'strikethrough', 'link', '|',
  'fontColor', 'highlight', '|', 'alignment', '|', 'bulletedList', 'numberedList', 'todoList', 'outdent', 'indent', '|',
  'insertImage', 'mediaEmbed', 'insertTable', 'blockQuote', 'codeBlock', 'horizontalLine', '|',
  'removeFormat', 'sourceEditing',
]
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

let loading
function loadCKEditor() {
  if (window.CKEDITOR?.ClassicEditor) return Promise.resolve(window.CKEDITOR.ClassicEditor)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = CKEDITOR_URL
      s.onload = () => (window.CKEDITOR?.ClassicEditor ? resolve(window.CKEDITOR.ClassicEditor) : reject(new Error('Editor failed to load.')))
      s.onerror = () => {
        loading = null
        s.remove()
        reject(new Error('Editor failed to load. Check your internet connection.'))
      }
      document.head.appendChild(s)
    })
  }
  return loading
}

async function uploadImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF image.')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Images must be 5 MB or smaller.')
  const res = await upload('/api/admin/media/upload', file)
  const url = res?.file || res?.url
  if (!url) throw new Error('Upload failed. Please try again.')
  return url
}

function MediaUploadAdapter(editor) {
  editor.plugins.get('FileRepository').createUploadAdapter = (loader) => ({
    upload: () => loader.file.then(uploadImage).then((url) => ({ default: url })),
    abort: () => {},
  })
}

/**
 * value: HTML. onChange(html). Like RichText it is uncontrolled while typing; pass a new
 * `resetKey` to load a different value (eg. after the post has been fetched).
 */
export default function PostEditor({ value = '', onChange, placeholder = 'Start writing your post…', resetKey, className }) {
  const host = useRef(null)
  const editor = useRef(null)
  const latest = useRef({ value, onChange })
  useLayoutEffect(() => {
    latest.current = { value, onChange }
  })
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    let instance = null
    const el = document.createElement('div')
    host.current.appendChild(el)
    loadCKEditor()
      .then((ClassicEditor) => {
        if (cancelled) return null
        return ClassicEditor.create(el, {
          extraPlugins: [MediaUploadAdapter],
          removePlugins: PREMIUM,
          toolbar: { items: TOOLBAR, shouldNotGroupWhenFull: false },
          placeholder,
          heading: {
            options: [
              { model: 'paragraph', title: 'Paragraph', class: 'ck-heading_paragraph' },
              { model: 'heading2', view: 'h2', title: 'Heading', class: 'ck-heading_heading2' },
              { model: 'heading3', view: 'h3', title: 'Subheading', class: 'ck-heading_heading3' },
              { model: 'heading4', view: 'h4', title: 'Small heading', class: 'ck-heading_heading4' },
            ],
          },
          image: { toolbar: ['imageTextAlternative', 'toggleImageCaption', '|', 'imageStyle:inline', 'imageStyle:block', 'imageStyle:side', '|', 'linkImage'] },
          table: { contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells', 'tableProperties'] },
          link: { addTargetToExternalLinks: true, defaultProtocol: 'https://' },
          mediaEmbed: { previewsInData: true },
          initialData: latest.current.value || '',
        })
      })
      .then((ed) => {
        if (!ed) return
        if (cancelled) return ed.destroy()
        instance = ed
        editor.current = ed
        ed.model.document.on('change:data', () => latest.current.onChange?.(ed.getData()))
        setReady(true)
      })
      .catch((e) => !cancelled && setError(e.message || 'Editor failed to load.'))
    return () => {
      cancelled = true
      editor.current = null
      if (instance) instance.destroy().catch(() => {}).finally(() => el.remove())
      else el.remove()
    }
    // The editor is created once; `resetKey` below swaps its content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const ed = editor.current
    if (ed && ed.getData() !== (latest.current.value || '')) ed.setData(latest.current.value || '')
  }, [resetKey])

  return (
    <div className={cx('post-editor', className)}>
      {!ready && !error && <div className="grid min-h-40 place-items-center rounded-xl border border-line text-sm text-ink-2">Loading editor…</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div ref={host} />
    </div>
  )
}
