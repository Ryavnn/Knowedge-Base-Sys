import {useForm} from "react-hook-form"
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/authContext";

const Login = () => {
  const {login} = useAuth()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    formState: {errors},
  } = useForm();


  const onSubmit = async (data)=>{
    try{
      const response = await login(data)
      console.log(response)
      const role = response.user.role
      if (role == "admin"){
        navigate("/admin-dash")
      }else if(role == "editor"){
        navigate("/editor-dash/articles")
      }else{
        navigate("/viewer-page")
      }

      
    }catch(error){
      setError("root", {
        type: "server",
        message: error.message || "Invalid email or password. Please try again.",
      });
    }
  }
  return (
    <div className="bg-white h-screen flex flex-col justify-center items-center w-full gap-4">
      <h1 className="text-3xl font-bold text-black">
        tib<span className="text-red-700">ER</span>bu
      </h1>
      <div className="bg-white rounded-md  w-96 shadow-md p-4 flex flex-col items-center">
        <h1 className="text-2xl font-bold text-gray-600">Sign in</h1>
        <form
          className="flex flex-col gap-2 w-full"
          onSubmit={handleSubmit(onSubmit)}
        >
          <label className="flex flex-col gap-2">
            Email:
            <input
              {...register("email", { required: "Email is required" })}
              type="email"
              placeholder="johndoe@gmail.com"
            />
          </label>
          {errors.email && (
            <div className="text-red-500">{errors.email.message}</div>
          )}
          <label className="flex flex-col gap-2">
            Password:
            <input
              {...register("password", {
                required: "Password is required",
                minLength: {
                  value: 8,
                  message: "Password must be more than 8 characters",
                },
              })}
              type="password"
              placeholder="Password"
              className="border border-gray-300 rounded-md p-2"
            />
            {errors.password && (
              <div className="text-red-500 text-sm">{errors.password.message}</div>
            )}
          </label>

          {errors.root && (
            <p className="text-red-600 text-sm text-center font-medium">
              {errors.root.message}
            </p>
          )}

          <button
            type="submit"
            className="w-full bg-red-700 p-2 rounded-md text-white hover:bg-red-800 transition-colors mt-2"
          >
            Sign in
          </button>
        </form>
        <Link to="/register" className="underline text-blue-800">
          Dont have an account? create one
        </Link>
      </div>
    </div>
  );
}

export default Login