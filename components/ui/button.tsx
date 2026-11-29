import React from 'react'

// Native-button adaptation of the shadcn/ui New York Button (MIT).
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'secondary' | 'ghost'
  size?: 'default' | 'sm' | 'lg' | 'icon'
}
export const Button = React.forwardRef<HTMLButtonElement, Props>(
  ({ className = '', variant = 'default', size = 'default', ...props }, ref) => (
    <button ref={ref} data-slot="button" data-variant={variant} data-size={size}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors px-4 py-2 ${className}`}
      {...props} />
  )
)
Button.displayName = 'Button'
