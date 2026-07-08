import './App.css'
import { Route, BrowserRouter as Router, Routes, } from "react-router-dom"
import { AuthProvider } from './hooks/authContext'
import ProtectedRoutes from './hooks/protectedRoutes'
import ViewerPage from './layout/pages/dash/viewerPage'
import AdminDashboard from './layout/pages/dash/adminDashboard'
import EditorDashboard from './layout/pages/dash/editorDashboard'
import Login from './layout/pages/auth/login'
import Register from './layout/pages/auth/register'
import RoleBasedRoute from './layout/pages/auth/RoleBasedRoute'

function App() {


  return (
    <>
      <Router>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/viewer-page"
              element={
                <ProtectedRoutes>
                  <RoleBasedRoute allowedRole="viewer">
                    <ViewerPage />
                  </RoleBasedRoute>
                </ProtectedRoutes>
              }
            />
            <Route
              path="/admin-dash"
              element={
                <ProtectedRoutes>
                  <RoleBasedRoute allowedRole="admin">
                    <AdminDashboard />
                  </RoleBasedRoute>
                </ProtectedRoutes>
              }
            />
            <Route
              path="/editor-dash"
              element={
                <ProtectedRoutes>
                  <RoleBasedRoute allowedRole="editor">
                    <EditorDashboard />
                  </RoleBasedRoute>
                </ProtectedRoutes>
              }
            />
          </Routes>
        </AuthProvider>
      </Router>
    </>
  );
}

export default App
