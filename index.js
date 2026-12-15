import {onPress, upKey} from './src/keys.js?v=3'
import levels from './src/levels.js?v=3'
import sleep from './src/sleep.js?v=3'
import Body from './src/body.js?v=3'
import Goal from './src/goal.js?v=3'
import Guy from './src/guy.js?v=3'
import Bar from './src/bar.js?v=3'
import Title from './src/title.js?v=3'
import {GOAL_FX, JUMP_FX, DEATH_FX, ON_FX, OFF_FX, playWin, playMusic} from './src/sound.js?v=3'
import create from './src/create.js?v=3'
import {WIDTH, HEIGHT} from './src/dimensions.js?v=3'
import Counter from './src/counter.js?v=3'
import Spikes from './src/spikes.js?v=3'
import Controls from './src/controls.js?v=3'
import Editor from './src/editor.js?v=3'
import Touch from './src/touch.js?v=3'

class Scene extends Body {
  constructor (game, levels) {
    super(document.getElementById('game'))
    this.deaths = new Counter(document.getElementById('death-counter'))
    this.stars = new Counter(document.getElementById('level-counter'))
    this.congrats = new Body(document.getElementById('congrats'))
    this.esc = new Body(document.getElementById('esc'))
    this.game = game
    this.levels = levels
    this.bars = []
    this.spikes = []
    this.paused = false
    this.guy = new Guy
    this.append(this.guy)
    this.goal = new Goal
    this.append(this.goal)
    this.index = 0
  }

  get fromURL () {
    return !!this._fromURL
  }

  set fromURL (value) {
    this._fromURL = !!value
    this.esc.hidden = !this.fromURL
  }

  keydown ({key}) {
    switch (key) {
      case 'Enter':
        if (this.finished) {
          this.fromURL = false
          this.levels = levels
          this.game.state = 'title'
          playMusic()
        }
        break
      case 'Escape':
        if (this.fromURL) {
          this.fromURL = false
          this.levels = levels
          this.game.state = 'title'
          playMusic()
        }
        break
    }
  }

  get on () {
    return this._on
  }

  set on (value) {
    this._on = value
    document.body.classList.toggle('on', value)
    document.body.classList.toggle('off', !value)
  }

  get index () {
    return this._index
  }

  set index (value) {
    this._index = Math.min(this.levels.length, Math.max(value || 0))

    this.on = true
    this.stars.value = this.index
    while (this.bars.length) this.bars.pop().remove()
    while (this.spikes.length) this.spikes.pop().remove()

    if (this.finished) {
      this.guy.hidden = true
      this.congrats.hidden = false
      playWin()
      return
    }

    const [guy, goal, bars, spikes] = this.level
    this.guy.load(...guy)
    this.guy.hidden = false
    this.goal.load(...goal)
    this.goal.hidden = false
    this.congrats.hidden = true

    for (const values of bars) {
      const bar = new Bar(...values)
      this.append(bar)
      this.bars.push(bar)
    }

    for (const values of spikes) {
      const spike = new Spikes(...values)
      this.append(spike)
      this.spikes.push(spike)
    }
  }

  get level () {
    return this.levels[this.index]
  }

  get finished () {
    return this.index >= this.levels.length
  }

  async advance () {
    GOAL_FX.play()
    this.paused = true
    document.body.classList.add('finish')
    await sleep(1000)
    this.index += 1
    document.body.classList.remove('finish')
    await sleep(1000)
    if (this.finished) {
      this.goal.hidden = true
    } else {
      this.paused = false
    }
  }

  async death () {
    DEATH_FX.play()
    this.deaths.value += 1
    this.paused = true
    const death = document.getElementById('death')
    death.setAttribute('x', this.guy.x - 32 + this.guy.width / 2)
    death.setAttribute('y', this.guy.y - 32 + this.guy.height / 2)
    this.guy.element.setAttribute('hidden', true)
    document.body.classList.add('dying')
    await sleep(700)
    document.body.classList.remove('dying')
    this.reset()
    this.guy.element.removeAttribute('hidden')
    this.paused = false
  }

  reset () {
    this.guy.load(...this.level[0])
  }

  lost () {
    return this.guy.bottom > HEIGHT || this.bars.some((bar) =>
      bar.on === this.on && bar.overlaps(this.guy)
    ) || this.spikes.some((spike) =>
      spike.on === this.on && spike.overlaps(this.guy)
    )
  }

  setBounds (body) {
    const {bounds} = body

    bounds.left = -body.left
    bounds.right = WIDTH - body.right
    bounds.top = -body.top
    bounds.bottom = HEIGHT - body.bottom + 1

    for (const bar of this.bars) {
      if (bar.on !== this.on) continue

      if (bar.top < body.bottom && bar.bottom > body.top) {
        if (bar.isRightOf(body)) {
          bounds.right = Math.min(bounds.right, bar.left - body.right)
        } else if (bar.isLeftOf(body)) {
          bounds.left = Math.max(bounds.left, bar.right - body.left)
        }
      }

      if (bar.left < body.right && bar.right > body.left) {
        if (bar.isBelow(body)) {
          bounds.bottom = Math.min(bounds.bottom, bar.top - body.bottom)
        } else if (bar.isAbove(body)) {
          bounds.top = Math.max(bounds.top, bar.bottom - body.top)
        }
      }
    }

    return bounds
  }

  tick (scale) {
    if (this.paused || this.hidden) return

    this.guy.tick(scale)

    const {left, right} = this.setBounds(this.guy)
    this.guy.x += Math.min(right, Math.max(left, this.guy.vx))

    const {top, bottom} = this.setBounds(this.guy)
    this.guy.y += Math.min(bottom, Math.max(top, this.guy.vy))

    if (bottom === 0) {
      this.guy.vy = upKey() ? -scale(1200) : 0
      if (upKey()) JUMP_FX.play()
    } else {
      this.guy.vy = Math.min(scale(600), this.guy.vy + scale(120))
    }

    if (this.lost()) {
      this.death()
    } else if (this.guy.overlaps(this.goal)) {
      this.advance()
    }
  }
}

class Game {
  constructor () {
    this.title = new Title(this)
    this.controls = new Controls(this)
    this.scene = new Scene(this, levels)
    this.editor = new Editor(
      [[[100, 300], [500, 300], [[84,361,362,48,1]], [[446,401,176,8,1,"up"]]]],
      this
    )
    this.dialog = document.getElementById('dialog')
    this.touch = new Touch(this)
    onPress(1, this.toggle.bind(this))
    document.addEventListener('keydown', this.keydown.bind(this))
  }

  toggle () {
    this.scene.on = !this.scene.on
    if (this.scene.on) OFF_FX.play()
    else ON_FX.play()
  }

  keydown (event) {
    if (event.key === ' ') this.toggle()
    if (!this.scene.hidden) this.scene.keydown(event)
    else if (!this.controls.hidden) this.controls.keydown(event)
    else if (!this.title.hidden) this.title.keydown(event)
  }

  get state () {
    return this._state
  }

  set state (value) {
    this._state = value
    document.body.dataset.state = value
    this.touch.element.hidden = !(
      this.state === 'play' &&
      document.documentElement.classList.contains('touch')
    )

    this.scene.hidden = this.state !== 'play'
    this.title.hidden = this.state !== 'title'
    this.controls.hidden = this.state !== 'controls'
    this.editor.hidden = this.state !== 'edit'
    this.dialog.hidden = this.state !== 'edit'
  }

  tick (scale) {
    this.scene.tick(scale)
    this.controls.tick(scale)
  }
}

const game = new Game

const level = new URL(window.location).searchParams.get('level')
if (level) {
  try {
    game.scene.levels = [JSON.parse(level)]
    game.scene.fromURL = true
    game.scene.index = 0
    game.state = 'play'
  } catch (error) {}
}

// The physics were tuned at 60 frames per second, and the jump only works out
// the same at that rate (at 120 Hz, as on iPhone/iPad ProMotion screens, the
// guy jumped half as high). So the game always steps in fixed 1/60 s ticks,
// running as many as the elapsed time calls for, whatever the screen's rate.
const STEP = 1000 / 60
const scale = (value) => Math.round(value * STEP / 1000)
let previous = null
let elapsed = 0
requestAnimationFrame(function tick (time) {
  if (previous === null) previous = time
  // Cap it so a long pause (switching apps on a phone, a hidden tab) can't
  // fast-forward the game.
  elapsed += Math.min(100, time - previous)
  previous = time
  while (elapsed >= STEP) {
    game.tick(scale)
    elapsed -= STEP
  }
  requestAnimationFrame(tick)
})
