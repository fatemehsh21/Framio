import * as yup from "yup";

// Sign Up Schema
export const signUpSchema = yup.object({
  name: yup.string().trim().required().min(2, "Full name is required"),
  email: yup
    .string()
    .trim()
    .required()
    .email("Please enter a valid email address"),
  password: yup
    .string()
    .required()
    .min(8, "Password must be at least 8 characters"),
  confirmPassword: yup
    .string()
    .required()
    .oneOf([yup.ref("password")], "Passwords do not match"),
});

// Sign In Schema
export const signInSchema = yup.object({
  email: yup
    .string()
    .trim()
    .required()
    .email("Please enter a valid email address"),
  password: yup
    .string()
    .required()
    .min(8, "Password must be at least 8 characters"),
  rememberMe: yup
    .boolean()
    .default(true)
    .defined(),
});

// Types
export type SignUpFormValues = yup.InferType<typeof signUpSchema>;
export type SignInFormValues = yup.InferType<typeof signInSchema>;
