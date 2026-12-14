const HOVER_FINE_QUERY = '(hover: hover) and (pointer: fine)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

let hasStarted = false

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

export function startCursorLight() {
  if (
    hasStarted ||
    typeof window === 'undefined' ||
    !window.matchMedia(HOVER_FINE_QUERY).matches
  ) {
    return
  }

  hasStarted = true
  const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY)

  let animationFrame = null
  let latestPointer = null

  const handlePointerMove = (event) => {
    if (event.pointerType === 'touch' || reducedMotion.matches) {
      return
    }

    const target = event.target instanceof Element
      ? event.target.closest('[data-cursor-light]')
      : null

    if (!target) return

    latestPointer = {
      target,
      clientX: event.clientX,
      clientY: event.clientY,
    }

    if (animationFrame !== null) return

    animationFrame = window.requestAnimationFrame(() => {
      animationFrame = null

      if (reducedMotion.matches) return

      const pointer = latestPointer
      if (!pointer?.target.isConnected) return

      const { target: button, clientX, clientY } = pointer
      const bounds = button.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return

      const localX = clientX - bounds.left
      const localY = clientY - bounds.top
      const nx = clamp((bounds.width / 2 - localX) / (bounds.width / 2), -1, 1)
      const ny = clamp((bounds.height / 2 - localY) / (bounds.height / 2), -1, 1)
      const distance = clamp(Math.hypot(nx, ny) / Math.SQRT2, 0, 1)
      const blur = 12 + 12 * distance

      button.style.setProperty('--mx', `${localX}px`)
      button.style.setProperty('--my', `${localY}px`)
      button.style.setProperty('--sx', `${nx * 16}px`)
      button.style.setProperty('--sy', `${ny * 12}px`)
      button.style.setProperty('--blur', `${blur}px`)
    })
  }

  document.addEventListener('pointermove', handlePointerMove, { passive: true })
}
