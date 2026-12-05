import { api, ApiError } from "@/lib/api";

/** The admin's authenticator code: a wrong one says so, not "check the email" (the email code's message). */
export async function verifySecondStep(code: string) {
  try {
    return await api.verifySecondStep(code);
  } catch (e) {
    throw e instanceof ApiError && e.code === "invalid_code" ? new ApiError("invalid_second_code") : e;
  }
}
