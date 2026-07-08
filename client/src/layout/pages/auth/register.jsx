import { useForm } from "react-hook-form";
import { Link,useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/authContext";

const Register = () => {
  const navigate = useNavigate()
  const {register: registerUser} = useAuth();
      const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
        watch,
      } = useForm();
      const password = watch("password")
    
      const onSubmit = async (data)=>{
        const {confirmPassword, ...payload} = data
        try{
          await registerUser(payload)
          navigate("/login")
        } catch (error) {
      setError("email", {
        type: "server",
        message: error.message || "Registration failed",
      });
    }

      };
  return (
    <div className="bg-white h-screen flex flex-col justify-center items-center w-full gap-4">
      <h1 className="text-3xl font-bold text-black">
        tib<span className="text-red-700">ER</span>bu
      </h1>
      <div className="bg-white rounded-md  w-96 shadow-md p-4 flex flex-col items-center">
        <h1 className="text-2xl font-bold text-gray-600">Sign Up
        </h1>
        <form
          className="flex flex-col gap-2 w-full"
          onSubmit={handleSubmit(onSubmit)}
        >
            <>
              <label className="flex flex-col gap-2">
                Full name:
                <input
                  {...register("full_name", { required: "Name is required" })}
                  placeholder="John Do"
                />
              </label>
              {errors.fullName && (
                <div className="text-red-500">{errors.full_name.message}</div>
              )}
            </>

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
            />
            {errors.password && (
              <div className="text-red-500">{errors.password.message}</div>
            )}
          </label>
  
            <>
              <label className="flex flex-col gap-2">
                Confirm Password:
                <input
                  {...register("confirmPassword", {
                    required: "Password is required",
                    validate: (value) =>
                      value === password || "Password does not match",
                  })}
                  type="password"
                  placeholder="Confirm Password"
                />
              </label>
              {errors.confirmPassword && (
                <div className="text-red-500">
                  {errors.confirmPassword.message}
                </div>
              )}
            </>

          <button
            type="submit"
            className="w-full bg-red-700 p-2 rounded-md text-white"
          >Sign up
          </button>
        </form>
        <Link to="/login" className="underline text-blue-800">
          Already have an account, login
        </Link>
      </div>
    </div>
  );
}

export default Register