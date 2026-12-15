import { Component } from 'react'

// Catches a screen that crashes or can't download, so the game never turns into a blank page.
// With `home`, the player can step back to the map; without it, a reload is the way out.
export class Crash extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }

  home = () => { this.props.home(); this.setState({ failed: false }) }

  render() {
    if (!this.state.failed) return this.props.children
    const { home } = this.props
    return (
      <main className="crash" role="alert">
        <h1>This screen didn't open</h1>
        <p>{navigator.onLine
          ? 'Something went wrong. Your saved progress is still on this device.'
          : "You're offline, and this screen may not be downloaded yet. Your saved progress is still on this device."}</p>
        <button className="btn primary wide" onClick={() => location.reload()}>Reload the game</button>
        {home && <button className="btn wide" onClick={this.home}>Back to the map</button>}
      </main>
    )
  }
}
