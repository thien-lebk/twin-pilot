import { Link } from 'react-router-dom'

export function Logo() {
  return (
    <Link to="/" aria-label="IMKAN — project discovery" className="group flex items-center gap-3">
      <span className="h-1.5 w-1.5 bg-brand-500 transition-transform duration-300 group-hover:scale-125" />
      <span className="text-[0.95rem] font-semibold tracking-[0.42em] text-white">IMKAN</span>
    </Link>
  )
}
