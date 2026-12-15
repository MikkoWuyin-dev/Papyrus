import type { ButtonHTMLAttributes } from 'react'

/** A round, 44px tap target (Apple's minimum comfortable size). */
export function IconButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`grid size-11 shrink-0 place-items-center rounded-full text-neutral-700 transition active:scale-95 active:bg-black/5 dark:text-neutral-300 dark:active:bg-white/10 ${className}`}
      {...props}
    />
  )
}
