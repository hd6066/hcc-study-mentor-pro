import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'ghost'
const styles: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg hover:opacity-90',
  ghost: 'border border-border bg-surface text-text hover:bg-surface-2',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-medium transition-opacity ${styles[variant]} ${className}`}
    />
  )
}
