import {TOUCH} from './keys.js?v=3'

// Phones and tablets get on-screen buttons and tap-to-select menus.
const isTouch = () => (
  window.matchMedia('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0
)

// Calls f for a quick tap (finger, pen, or mouse) on the element.
const onTap = (element, f) => {
  let start = null
  element.addEventListener('pointerdown', (event) => {
    if (event.button > 0) return
    start = {id: event.pointerId, x: event.clientX, y: event.clientY}
  })
  element.addEventListener('pointerup', (event) => {
    if (!start || start.id !== event.pointerId) return
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    start = null
    if (moved < 30) f(event)
  })
  element.addEventListener('pointercancel', () => { start = null })
}

// Screen position to the 768x480 game coordinates.
const toSVG = (svg, {clientX, clientY}) => {
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  return point.matrixTransform(svg.getScreenCTM().inverse())
}

export default class Touch {
  constructor (game) {
    this.game = game
    this.element = document.getElementById('touch')
    this.resets = []

    if (isTouch()) document.documentElement.classList.add('touch')

    for (const button of this.element.querySelectorAll('button')) {
      this.wire(button)
    }

    // Menus and end screens: tap instead of pressing Enter or Escape.
    // Pointer events are used (not click) because iOS Safari doesn't
    // reliably send clicks to SVG shapes.
    const title = this.game.title
    onTap(document, (event) => {
      if (!this.game.controls.hidden) {
        this.game.state = 'title'
        return
      }
      if (title.hidden) return
      // Fingers get the whole screen: tapping the Controls line opens it,
      // anywhere else starts the game. A mouse has to hit a menu item.
      const {y} = toSVG(title.element, event)
      const onTitle = title.element.contains(event.target)
      if (event.pointerType === 'mouse' && !onTitle) return
      const index = event.target.closest('.menu .item')
        ? title.items.indexOf(event.target.closest('.menu .item'))
        : event.pointerType === 'mouse' ? -1
        : onTitle && y >= 321 && y < 353 ? 1 : 0
      if (index < 0) return
      title.selected = index
      if (title.selected === index) title.choose()
    })

    onTap(document.getElementById('game'), (event) => {
      if (this.game.scene.finished) {
        this.game.scene.keydown({key: 'Enter'})
      } else if (event.target.closest('#esc')) {
        this.game.scene.keydown({key: 'Escape'})
      }
    })

    // Stop iOS from pinch-zooming, scrolling, or opening the callout menu.
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(type, (event) => event.preventDefault())
    }
    document.addEventListener('touchmove', (event) => {
      if (!event.target.closest('#dialog')) event.preventDefault()
    }, {passive: false})
    document.addEventListener('contextmenu', (event) => {
      if (document.documentElement.classList.contains('touch')) {
        event.preventDefault()
      }
    })

    // Let go of everything if the app is backgrounded mid-press.
    const releaseAll = () => {
      TOUCH.clear()
      for (const reset of this.resets) reset()
    }
    window.addEventListener('blur', releaseAll)
    document.addEventListener('visibilitychange', releaseAll)
  }

  wire (button) {
    const {key, action} = button.dataset
    const pointers = new Set

    const press = (event) => {
      event.preventDefault()
      // A touch screen means touch controls, even if detection missed it.
      document.documentElement.classList.add('touch')
      if (button.setPointerCapture) {
        try { button.setPointerCapture(event.pointerId) } catch (error) {}
      }
      pointers.add(event.pointerId)
      button.classList.add('down')
      if (key) TOUCH.add(key)
      if (action === 'toggle' && pointers.size === 1) this.game.toggle()
    }

    const release = (event) => {
      pointers.delete(event.pointerId)
      if (pointers.size) return
      button.classList.remove('down')
      if (key) TOUCH.delete(key)
    }

    this.resets.push(() => {
      pointers.clear()
      button.classList.remove('down')
    })

    button.addEventListener('pointerdown', press)
    button.addEventListener('pointerup', release)
    button.addEventListener('pointercancel', release)
    button.addEventListener('lostpointercapture', release)
  }
}
