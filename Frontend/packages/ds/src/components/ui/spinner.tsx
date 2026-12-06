import { cn } from '../../lib/utils'
import { Loader2Icon, Search as SearchIcon } from "../../icons";

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon role="status" aria-label="Loading" className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }

/**
 * A search box's mark (B-631): the magnifier at rest, a spinner while the box's results are on their way, so a search
 * that asks the server never sits still. Takes the magnifier's own classes (position, size, colour).
 */
function SearchMark({ busy = false, className, ...props }: React.ComponentProps<"svg"> & { busy?: boolean }) {
  return busy
    ? <Loader2Icon role="status" aria-label="Searching" className={cn("animate-spin", className)} {...props} />
    : <SearchIcon aria-hidden className={className} {...props} />
}

export { SearchMark }
