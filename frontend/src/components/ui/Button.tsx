import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'icon'
type Size = 'sm' | 'md' | 'lg'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50'

const variants: Record<Variant, string> = {
  primary: 'bg-brand-500 text-white shadow-[0_10px_35px_rgba(179,18,27,0.32)] hover:bg-brand-400 active:scale-[0.98]',
  secondary: 'border border-white/20 bg-white/6 text-bone-50 backdrop-blur-md hover:border-white/40 hover:bg-white/12',
  ghost: 'text-bone-100 hover:bg-white/8 hover:text-white',
  icon: 'border border-white/15 bg-ink-950/35 text-bone-50 backdrop-blur-md hover:border-white/35 hover:bg-ink-950/60',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-sm',
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...props} />
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant
  size?: Size
}) {
  return <a className={cn(base, variants[variant], sizes[size], className)} {...props} />
}

export function IconButton({
  label,
  className,
  variant = 'icon',
  size = 'md',
  ...props
}: ButtonProps & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(base, variants[variant], size === 'sm' ? 'h-9 w-9' : 'h-11 w-11', 'shrink-0', className)}
      {...props}
    />
  )
}
