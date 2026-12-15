import {TOUCH} from './keys.js'

// Phones and tablets get on-screen buttons and tap-to-select menus.
const isTouch = () => (
  window.matchMedia('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0
)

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
    document.getElementById('controls').addEventListener('click', () => {
      this.game.state = 'title'
    })

    document.getElementById('congrats').addEventListener('click', () => {
      this.game.scene.keydown({key: 'Enter'})
    })

    document.getElementById('esc').addEventListener('click', () => {
      this.game.scene.keydown({key: 'Escape'})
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
