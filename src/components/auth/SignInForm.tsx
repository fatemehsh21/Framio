"use client";
import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "../ui/field";
import { Controller, useForm } from "react-hook-form";
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { Input } from "../ui/input";
import { Checkbox } from "../ui/checkbox";
import Link from "next/link";
import { Button } from "../ui/button";
import { useRouter } from "next/navigation";
import { SignInFormValues, signInSchema } from "@/lib/validations/auth.schema";
import { yupResolver } from "@hookform/resolvers/yup";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

function SignInForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: yupResolver(signInSchema),

    defaultValues: {
      email: "",
      password: "",
      rememberMe: true,
    },

    mode: "onChange",
  });

  const onSubmit = async (values: SignInFormValues) => {
    try {
      const { error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
        callbackURL: "/dashboard",
      });

      if (error) {
        toast.error(error.message || "Unable to sign in. Please try again.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  return (
    <Card className="border-border text-card-foreground shadow-elegant py-0 gap-0">
      <CardHeader className="px-6 pt-6 pb-6">
        <CardTitle className="font-semibold">Sign In</CardTitle>

        <CardDescription className="text-sm text-muted-foreground">
          Enter your credentials to access your account
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-6"
        >
          <FieldGroup className="gap-6">
            {/* Email Field */}
            <Controller
              name="email"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="email"
                    className="text-sm font-semibold text-white"
                  >
                    Email Address
                  </FieldLabel>

                  <div className="relative">
                    <Mail
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />

                    <Input
                      {...field}
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      autoComplete="email"
                      dir="ltr"
                      aria-invalid={fieldState.invalid}
                      disabled={isSubmitting}
                      className="h-10 border-[#30343E] bg-[#191D24] pl-10 text-sm text-white placeholder:text-slate-400 focus-visible:border-[#FFC52F] focus-visible:ring-[#FFC52F]/20"
                    />
                  </div>

                  {fieldState.invalid && (
                    <FieldError>{fieldState.error?.message}</FieldError>
                  )}
                </Field>
              )}
            />

            {/* Password Field */}
            <Controller
              name="password"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="password"
                    className="text-sm font-semibold text-white"
                  >
                    Password
                  </FieldLabel>

                  <div className="relative">
                    <LockKeyhole
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />

                    <Input
                      {...field}
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      dir="ltr"
                      aria-invalid={fieldState.invalid}
                      disabled={isSubmitting}
                      className="h-10 border-[#30343E] bg-[#191D24] pr-10 pl-10 text-sm text-white placeholder:text-slate-400 focus-visible:border-[#FFC52F] focus-visible:ring-[#FFC52F]/20"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((previous) => !previous)}
                      disabled={isSubmitting}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition-colors hover:text-white disabled:opacity-50"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {fieldState.invalid && (
                    <FieldError>{fieldState.error?.message}</FieldError>
                  )}
                </Field>
              )}
            />
          </FieldGroup>

          {/* Remember Me + Forgot Password */}
          <div className="flex items-center justify-between gap-3">
            <Controller
              name="rememberMe"
              control={control}
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rememberMe"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isSubmitting}
                  />

                  <label
                    htmlFor="rememberMe"
                    className="cursor-pointer text-sm text-white"
                  >
                    Remember me
                  </label>
                </div>
              )}
            />

            <Link
              href="/forgot-password"
              className="text-sm font-medium text-[#FFC52F] transition-colors hover:text-[#FFD966]"
            >
              Forgot password?
            </Link>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="size-5 animate-spin" />
                Signing In...
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>

        {/* Sign Up Link */}
        <p className="mt-7 text-center text-sm text-slate-400">
          Don&apos;t have an account?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-[#FFC52F] transition-colors hover:text-[#FFD966]"
          >
            Sign up
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default SignInForm;
