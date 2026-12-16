import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import { Spinner } from "@/components/ui/spinner";

// A loading button keeps its colours; a disabled one turns grey.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium tracking-[-0.005em] whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate] duration-150 ease-out outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px data-disabled:pointer-events-none data-disabled:shadow-none data-disabled:not-data-loading:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-loading:[&>svg:not([data-slot=spinner])]:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-brand-gold/45 bg-primary text-primary-foreground shadow-xs hover:border-brand-gold/70 hover:bg-primary-hover hover:shadow-sm data-disabled:not-data-loading:border-transparent data-disabled:not-data-loading:bg-muted",
        outline:
          "border-foreground/20 bg-background shadow-xs hover:border-foreground/35 hover:bg-surface aria-expanded:border-foreground/35 aria-expanded:bg-surface data-disabled:not-data-loading:border-border data-disabled:not-data-loading:bg-surface",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-foreground/13 aria-expanded:bg-foreground/13",
        ghost: "hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "border-destructive/25 bg-destructive/6 text-destructive hover:border-destructive/45 hover:bg-destructive/12 focus-visible:border-destructive/60 focus-visible:ring-destructive/30 data-disabled:not-data-loading:border-transparent data-disabled:not-data-loading:bg-muted",
        link: "underline decoration-foreground/35 underline-offset-4 hover:decoration-foreground",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5 pointer-coarse:h-11",
        xs: "h-6 gap-1 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 text-[0.8125rem] pointer-coarse:h-11",
        lg: "h-11 gap-2.5 px-6 text-[0.9375rem]",
        icon: "size-10 pointer-coarse:size-11",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 rounded-md pointer-coarse:size-11",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

// `loading` blocks clicks and submits but keeps keyboard focus on the button.
function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}) {
  const loadingProps = loading && {
    "aria-busy": true,
    "data-loading": "",
    focusableWhenDisabled: true,
  };
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || loading}
      {...props}
      {...loadingProps}
    >
      {loading && <Spinner />}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
