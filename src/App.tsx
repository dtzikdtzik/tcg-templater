import { CardCanvas } from './editor/CardCanvas'
import './App.css'

// The overall page layout: a top bar and three columns, like most design apps.
// The side panels are empty placeholders for now; later steps fill them in.
function App() {
  return (
    <div className="app">
      <header className="topbar">
        <h1>TCG Templater</h1>
      </header>

      <aside className="panel panel-left">
        <h2>Assets</h2>
        <p className="hint">Icons, frames and images will live here.</p>
      </aside>

      <main className="workspace">
        <CardCanvas pixelsPerMm={6} />
      </main>

      <aside className="panel panel-right">
        <h2>Properties</h2>
        <p className="hint">Select an element on the card to edit it.</p>
      </aside>
    </div>
  )
}

export default App
