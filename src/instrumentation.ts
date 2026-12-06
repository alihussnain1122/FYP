export function register(): void {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.MODEL_PROVIDER === "mock"
  ) {
    console.warn(
      "MODEL_PROVIDER=mock is active in production; application output is demonstration data.",
    );
  }
}
