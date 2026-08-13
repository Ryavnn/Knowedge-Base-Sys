import './App.css'
import { Route, BrowserRouter as Router, Routes, Navigate } from "react-router-dom"
import { AuthProvider } from './hooks/authContext'
import ProtectedRoutes from './hooks/protectedRoutes'
import ViewerPage from './layout/pages/dash/viewerPage'
import AdminDashboard from './layout/pages/dash/adminDashboard'
import EditorDashboard from './layout/pages/dash/editorDashboard'
import Login from './layout/pages/auth/login'
import Register from './layout/pages/auth/register'
import ResetPassword from './layout/pages/auth/resetPassword'
import SupportPage from './layout/pages/public/SupportPage'
import HomePage from './layout/pages/public/HomePage'
import RoleBasedRoute from './layout/pages/auth/RoleBasedRoute'
import CreateArticle from './components/editor/createArticle'
import EditArticle from './components/editor/editArticle'
import ArticleReviews from './components/editor/articleReviews'
import Drafts from './components/editor/drafts'
import Submisions from './components/editor/submisions'
import Articles from './components/editor/articles'
import EditorOverview from './components/editor/editorOverview'
import Settings from './layout/pages/dash/settings'
import Dashboard from './components/admin/layout/dashboard'
import Editors from './components/admin/layout/editors'
import ArticlesAdmin from './components/admin/layout/articles'
import Products from './components/admin/layout/products'
import Feedback from './components/admin/layout/feedback'
import ChatWidget from './components/ui/ChatWidget'
import ChatPage from './layout/pages/public/ChatPage'
import ChangelogPage from './layout/pages/public/ChangelogPage'
import ChangelogsAdmin from './components/admin/layout/changelogs'

function App() {


  return (
    <>
      <Router>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/changelog" element={<ChangelogPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              path="/viewer-page"
              element={<ViewerPage />}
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
            >
              <Route
                index
                element={<Navigate to="/admin-dash/admin-preview" replace />}
              />
              <Route path="admin-preview" element={<Dashboard />} />
              <Route path="editors-tab" element={<Editors />} />
              <Route path="articles-tab" element={<ArticlesAdmin />} />
              <Route path="products-tab" element={<Products />} />
              <Route path="changelogs-tab" element={<ChangelogsAdmin />} />
              <Route path="reviews&feedback" element={<Feedback />} />
            </Route>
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
            <Route
                index
                element={<Navigate to="/editor-dash/overview" replace />}
            />
              <Route path="overview" element={<EditorOverview />} />
              <Route path="create-article" element={<CreateArticle />} />
              <Route path="edit-article" element={<EditArticle />} />
              <Route path="reviews" element={<ArticleReviews />} />
              <Route path="drafts" element={<Drafts />} />
              <Route path="submissions" element={<Submisions />} />
              <Route path="articles" element={<Articles />} />
            </Route>
            <Route
              path="/settings"
              element={
                <ProtectedRoutes>
                  <Settings />
                </ProtectedRoutes>
              }
            />
            <Route path="/chat" element={<ChatPage />} />
          </Routes>
          <ChatWidget />
        </AuthProvider>
      </Router>
    </>
  );
}

export default App
