import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Host from './pages/Host.jsx'
import Tv from './pages/Tv.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/host/:kod" element={<Host />} />
      <Route path="/tv/:kod" element={<Tv />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
