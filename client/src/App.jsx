import './App.css'
import { Route, BrowserRouter as Router, Routes, } from "react-router-dom"
import KnowledgeDash from './layout/pages/knowledgeDash'
import Login from './layout/pages/login'
import Register from './layout/pages/register'
import { AuthProvider } from './hooks/authContext'
import ProtectedRoutes from './hooks/protectedRoutes'

function App() {


  return (
    <>
        <Router>
      <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/viewer-dash" element={
                <ProtectedRoutes>
                  <KnowledgeDash />
                </ProtectedRoutes>
                } />
            </Routes>
        </AuthProvider>
        </Router>
    </>
  )
}

export default App
