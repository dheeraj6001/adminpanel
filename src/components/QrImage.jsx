// A QR code rendered in the browser (no third-party service sees the encoded text).
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

export default function QrImage({ text, size = 220, className }) {
  const [src, setSrc] = useState({ text: null, url: '' })
  useEffect(() => {
    if (!text) return undefined
    let live = true
    QRCode.toDataURL(text, { width: size, margin: 1 }).then((url) => live && setSrc({ text, url }), () => {})
    return () => {
      live = false
    }
  }, [text, size])
  if (!text || src.text !== text) return <div className={className} style={{ width: size, height: size }} aria-busy="true" />
  return <img src={src.url} alt="QR code" width={size} height={size} className={className} />
}
