import './App.css'
import { Route, BrowserRouter as Router, Routes, Navigate } from "react-router-dom"
import { AuthProvider } from './hooks/authContext'
import ProtectedRoutes from './hooks/protectedRoutes'
import ViewerPage from './layout/pages/dash/viewerPage'
import AdminDashboard from './layout/pages/dash/adminDashboard'
import EditorDashboard from './layout/pages/dash/editorDashboard'
import Login from './layout/pages/auth/login'
import Register from './layout/pages/auth/register'
import RoleBasedRoute from './layout/pages/auth/RoleBasedRoute'
import CreateArticle from './components/editor/createArticle'
import EditArticle from './components/editor/editArticle'
import ArticleReviews from './components/editor/articleReviews'
import Drafts from './components/editor/drafts'
import Submisions from './components/editor/submisions'
import Articles from './components/editor/articles'
import Settings from './layout/pages/dash/settings'
import ChatWidget from './components/ui/ChatWidget'

function App() {


  return (
    <>
      <Router>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Login />} />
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
            >
              <Route index element={<Navigate to="/editor-dash/articles" replace />} />
              <Route path="create-article" element={<CreateArticle />} />
              <Route path="edit-article" element={<EditArticle />} />
              <Route path="reviews" element={<ArticleReviews />} />
              <Route path="drafts" element={<Drafts />} />
              <Route path="submissions" element={<Submisions />} />
              <Route path="articles" element={<Articles />} />
            </Route>
            <Route path='/settings' element={
              <ProtectedRoutes>
                <Settings />
              </ProtectedRoutes>
            } />
          </Routes>
          <ChatWidget />
        </AuthProvider>
      </Router>
    </>
  );
}

export default App
