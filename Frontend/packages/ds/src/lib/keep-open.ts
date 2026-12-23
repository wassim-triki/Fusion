/**
 * For a dialog, sheet or drawer: pressing a message (Undo, Retry) is not pressing outside it, so the panel stays open.
 * The caller's own handler still runs.
 */
export function keepOpenForToast<E extends CustomEvent<{ originalEvent: Event }>>(own?: (event: E) => void) {
  return (event: E) => {
    const target = event.detail.originalEvent.target;
    if (target instanceof Element && target.closest("[data-sonner-toaster]")) event.preventDefault();
    own?.(event);
  };
}
