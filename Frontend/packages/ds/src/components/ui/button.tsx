import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "../../lib/utils"
import { useWriteLock } from "../../lib/write-lock"
import { Spinner } from "./spinner"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-control border border-transparent bg-clip-padding type-label whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        // Quiet beside the primary, never lost in the page: a raised face with its own edge on any surface (B-788).
        outline:
          "border-raised-border bg-raised text-foreground shadow-xs hover:bg-accent aria-expanded:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-foreground/5 hover:text-foreground aria-expanded:bg-foreground/5 aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        // AI writes or suggests: a soft flat tint of its own hue, full strength while it works.
        ai: "border-ai/25 bg-ai/10 text-ai hover:bg-ai/16 focus-visible:border-ai/50 focus-visible:ring-ai/25 disabled:opacity-100 dark:bg-ai/14 dark:hover:bg-ai/22",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // Two heights (B-776): `h-control` for a page or toolbar, `h-control-sm` for dense spots; xs only for marks.
        default:
          "h-control gap-1.5 px-3 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5",
        xs: "h-6 gap-1 rounded-control-sm px-2 type-meta-strong has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-control-sm gap-1 rounded-control-sm px-2.5 type-control-label has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        icon: "size-control",
        "icon-xs":
          "size-6 rounded-control-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-control-sm rounded-control-sm",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  writes = false,
  pending = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** It changes something: while changes are locked (seeing Fusion as someone) it stays, disabled, saying why. */
    writes?: boolean
    /** Its action is on its way: a spinner before the label, and no second click. */
    pending?: boolean
  }) {
  const locked = useWriteLock()
  const lock = writes ? locked : null
  if (pending && !asChild) {
    const { children, disabled: _disabled, ...rest } = props
    const parts = React.Children.toArray(children)
    // The spinner takes the place of a leading icon or face: a first element with nothing inside, before the words.
    const first = parts[0]
    const leads =
      React.isValidElement<{ children?: React.ReactNode }>(first) &&
      first.props.children === undefined &&
      (parts.length > 1 || size?.startsWith("icon"))
    return (
      <button
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }), "disabled:opacity-100")}
        {...rest}
        disabled
        aria-busy
      >
        <Spinner data-icon="inline-start" aria-hidden />
        {leads ? parts.slice(1) : parts}
      </button>
    )
  }
  if (!lock) {
    const Comp = asChild ? Slot.Root : "button"
    return (
      <Comp
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    )
  }

  // Locked: a plain disabled button; a link it would have been keeps only its content.
  const { children, onClick: _onClick, ...rest } = props
  const content = asChild && React.isValidElement<{ children?: React.ReactNode }>(children) ? children.props.children : children
  const button = (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...rest}
      type="button"
      disabled
    >
      {content}
    </button>
  )

  // A disabled button takes no pointer or focus, so the wrapper carries the reason.
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="inline-flex cursor-not-allowed rounded-control outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            {button}
          </span>
        </TooltipTrigger>
        <TooltipContent>{lock}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export { Button, buttonVariants }
