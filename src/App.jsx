import { Component } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Host from './pages/Host.jsx'
import Tv from './pages/Tv.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-stage px-6 text-center text-white">
          <p className="max-w-lg text-lg leading-relaxed">
            Nie udało się uruchomić Domówka Show. Sprawdź konfigurację Firebase w pliku .env i odśwież stronę.
          </p>
        </main>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/host/:kod" element={<Host />} />
        <Route path="/tv/:kod" element={<Tv />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  )
}
