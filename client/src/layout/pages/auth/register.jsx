import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/authContext";
import { Eye, EyeOff } from "lucide-react";

const Register = () => {
  const navigate = useNavigate();
  const { register: registerUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
    watch,
  } = useForm();
  
  const password = watch("password");

  const onSubmit = async (data) => {
    setIsLoading(true);
    const { confirmPassword, ...payload } = data;
    try {
      await registerUser(payload);
      navigate("/");
    } catch (error) {
      setError("root", {
        type: "server",
        message: error.message || "Registration failed. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white h-screen flex flex-col justify-center items-center w-full gap-4">
      <h1 className="text-3xl font-bold text-black">
        tib<span className="text-red-700">ER</span>bu
      </h1>
      <div className="bg-white rounded-md w-96 shadow-md p-6 flex flex-col items-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">Sign Up</h1>
        
        <form
          className="flex flex-col gap-3 w-full"
          onSubmit={handleSubmit(onSubmit)}
        >
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Full name
            <input
              {...register("full_name", { required: "Name is required" })}
              placeholder="John Doe"
              className="border border-gray-300 rounded-md p-2 font-normal"
            />
          </label>
          {errors.full_name && (
            <div className="text-red-500 text-xs">{errors.full_name.message}</div>
          )}

          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Email
            <input
              {...register("email", { required: "Email is required" })}
              type="email"
              placeholder="johndoe@gmail.com"
              className="border border-gray-300 rounded-md p-2 font-normal"
            />
          </label>
          {errors.email && (
            <div className="text-red-500 text-xs">{errors.email.message}</div>
          )}

          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Password
            <div className="relative">
              <input
                {...register("password", {
                  required: "Password is required",
                  minLength: {
                    value: 8,
                    message: "Password must be more than 8 characters",
                  },
                })}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                className="border border-gray-300 rounded-md p-2 font-normal w-full pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {errors.password && (
            <div className="text-red-500 text-xs">{errors.password.message}</div>
          )}
  
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Confirm Password
            <div className="relative">
              <input
                {...register("confirmPassword", {
                  required: "Password is required",
                  validate: (value) =>
                    value === password || "Passwords do not match",
                })}
                type={showConfirmPassword ? "text" : "password"}
                placeholder="••••••••"
                className="border border-gray-300 rounded-md p-2 font-normal w-full pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {errors.confirmPassword && (
            <div className="text-red-500 text-xs">{errors.confirmPassword.message}</div>
          )}

          {errors.root && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-md border border-red-100 font-medium text-center">
              {errors.root.message}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-red-700 p-2 rounded-md text-white hover:bg-red-800 transition-colors mt-2 disabled:opacity-50"
          >
            {isLoading ? "Signing up..." : "Sign up"}
          </button>
        </form>
        
        <div className="mt-4 text-sm">
          <span className="text-gray-500">Already have an account? </span>
          <Link to="/" className="font-semibold text-blue-600 hover:underline">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;