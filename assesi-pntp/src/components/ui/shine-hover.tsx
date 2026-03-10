import { Button } from "@/components/ui/button"

/**
 * GreenShineButton — Assesi brand green button with a shine sweep on hover.
 * Use this (or variant="green" on <Button>) for all primary green CTAs.
 */
const GreenShineButton = ({
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button>) => {
  return (
    <Button variant="green" className={className} {...props}>
      {children}
    </Button>
  )
}

export default GreenShineButton
