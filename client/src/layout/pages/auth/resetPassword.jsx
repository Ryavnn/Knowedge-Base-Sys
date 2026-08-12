import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BASE_URL } from "@/config";
import { Eye, EyeOff, CheckCircle2 } from "lucide-react";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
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
    try {
      const res = await fetch(`${BASE_URL}/api/v1/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password: data.password,
        }),
      });

      const responseData = await res.json();

      if (!res.ok) {
        throw new Error(responseData.message || "Failed to reset password.");
      }

      setIsSuccess(true);
    } catch (error) {
      setError("root", {
        type: "server",
        message: error.message || "Something went wrong. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="bg-white h-screen flex flex-col justify-center items-center w-full gap-4">
        <div className="bg-white rounded-md w-96 shadow-md p-6 flex flex-col items-center text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Invalid Link</h1>
          <p className="text-sm text-gray-500 mb-6">
            This password reset link is invalid or missing the token. Please request a new one.
          </p>
          <Link
            to="/login"
            className="w-full bg-red-700 p-2 rounded-md text-white hover:bg-red-800 transition-colors"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white h-screen flex flex-col justify-center items-center w-full gap-4">
      <h1 className="text-3xl font-bold text-black">
        tib<span className="text-red-700">ER</span>bu
      </h1>
      <div className="bg-white rounded-md w-96 shadow-md p-6 flex flex-col items-center">
        {isSuccess ? (
          <div className="flex flex-col items-center text-center w-full">
            <CheckCircle2 className="size-16 text-green-500 mb-4" />
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Password Reset</h1>
            <p className="text-sm text-gray-500 mb-6">
              Your password has been successfully reset. You can now log in with your new password.
            </p>
            <Link
              to="/login"
              className="w-full bg-red-700 p-2 rounded-md text-white hover:bg-red-800 transition-colors"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Set New Password</h1>
            <p className="text-sm text-gray-500 text-center mb-6">
              Please enter your new password below.
            </p>
            
            <form
              className="flex flex-col gap-3 w-full"
              onSubmit={handleSubmit(onSubmit)}
            >
              <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                New Password
                <div className="relative">
                  <input
                    {...register("password", {
                      required: "Password is required",
                      minLength: {
                        value: 8,
                        message: "Password must be at least 8 characters",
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
                Confirm New Password
                <div className="relative">
                  <input
                    {...register("confirmPassword", {
                      required: "Please confirm your password",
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
                {isLoading ? "Resetting..." : "Reset Password"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
