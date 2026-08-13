import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/authContext";
import { BASE_URL } from "@/config";
import { Eye, EyeOff } from "lucide-react";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState("login"); // "login" | "forgot" | "success"
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm();

  const {
    register: registerForgot,
    handleSubmit: handleSubmitForgot,
    formState: { errors: forgotErrors },
  } = useForm();

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      const response = await login(data);
      const role = response.user.role;
      if (role == "admin") {
        navigate("/admin-dash");
      } else if (role == "editor") {
        navigate("/editor-dash/overview");
      } else {
        navigate("/viewer-page");
      }
    } catch (error) {
      // Check if it's a rate limit error (429)
      const errorMsg = error.message?.includes("429") 
        ? "Too many login attempts. Please try again in a minute." 
        : error.message || "Invalid email or password. Please try again.";
        
      setError("root", {
        type: "server",
        message: errorMsg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onForgotSubmit = async (data) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/v1/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: data.email }),
      });
      
      if (!res.ok) {
        if (res.status === 429) {
          throw new Error("Too many requests. Please try again later.");
        }
        throw new Error("Something went wrong");
      }
      
      setView("success");
    } catch (error) {
      setError("forgotRoot", {
        type: "server",
        message: error.message,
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
        {view === "login" && (
          <>
            <h1 className="text-2xl font-bold text-gray-800 mb-4">Sign in</h1>
            <form
              className="flex flex-col gap-3 w-full"
              onSubmit={handleSubmit(onSubmit)}
            >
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
                <div className="flex justify-between items-center">
                  <span>Password</span>
                  <button 
                    type="button" 
                    onClick={() => setView("forgot")}
                    className="text-xs text-blue-600 hover:underline font-normal"
                  >
                    Forgot password?
                  </button>
                </div>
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
                {isLoading ? "Signing in..." : "Sign in"}
              </button>
            </form>
            <div className="mt-4 text-sm">
              <span className="text-gray-500">Don't have an account? </span>
              <Link to="/register" className="font-semibold text-blue-600 hover:underline">
                Create one
              </Link>
            </div>
          </>
        )}

        {view === "forgot" && (
          <>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Reset Password</h1>
            <p className="text-sm text-gray-500 text-center mb-6">
              Enter your email address and we'll send you a link to reset your password.
            </p>
            <form
              className="flex flex-col gap-3 w-full"
              onSubmit={handleSubmitForgot(onForgotSubmit)}
            >
              <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                Email address
                <input
                  {...registerForgot("email", { required: "Email is required" })}
                  type="email"
                  placeholder="johndoe@gmail.com"
                  className="border border-gray-300 rounded-md p-2 font-normal"
                />
              </label>
              {forgotErrors.email && (
                <div className="text-red-500 text-xs">{forgotErrors.email.message}</div>
              )}

              {forgotErrors.forgotRoot && (
                <div className="bg-red-50 text-red-600 text-sm p-3 rounded-md border border-red-100 font-medium text-center">
                  {forgotErrors.forgotRoot.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-red-700 p-2 rounded-md text-white hover:bg-red-800 transition-colors mt-2 disabled:opacity-50"
              >
                {isLoading ? "Sending..." : "Send Reset Link"}
              </button>
            </form>
            <button
              onClick={() => setView("login")}
              className="mt-4 text-sm font-semibold text-blue-600 hover:underline"
            >
              Back to login
            </button>
          </>
        )}

        {view === "success" && (
          <div className="flex flex-col items-center text-center">
            <div className="size-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Check your email</h1>
            <p className="text-sm text-gray-500 mb-6">
              If an account exists for that email, we've sent password reset instructions.
            </p>
            <button
              onClick={() => setView("login")}
              className="w-full bg-gray-100 text-gray-700 font-medium p-2 rounded-md hover:bg-gray-200 transition-colors"
            >
              Return to login
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;