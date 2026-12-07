/** The psofts "p" mark: white tile on the login panel, gradient tile elsewhere. */
export default function BrandMark({ size = 'sm', light = false }) {
  const box = size === 'lg' ? 'size-14 rounded-2xl text-[34px]' : 'size-[38px] rounded-[11px] text-[22px]'
  const look = light
    ? 'bg-white text-brand shadow-[inset_0_-4px_0_var(--color-accent)]'
    : 'bg-linear-135 from-brand-light via-brand to-brand-dark text-white shadow-[inset_0_-3px_0_var(--color-accent)]'
  return <div className={`grid shrink-0 place-items-center font-black italic ${box} ${look}`}>p</div>
}
