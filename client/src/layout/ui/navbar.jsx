import { useNavigate } from "react-router-dom"
import { useAuth } from "../../hooks/authContext"

const Navbar = () => {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = async () => {
    try {
      await logout()
      navigate("/login")
    }
    catch (error) {
      console.error("Logout failed:", error);
    }

  }
  return (
    <div>
      <button className="bg-blue-500 h-15 w-72" onClick={handleLogout}>Log out</button>
    </div>
  )
}

export default Navbar