import { GatewayError } from "npm:@lovable.dev/ai-gateway@0.2.1";

/** Turns a failed AI call into a safe message and status for the browser. */
export function describeGatewayError(error: unknown): { status: number; message: string } {
  if (error instanceof GatewayError) {
    console.error("gateway error", error.code, error.httpStatus, JSON.stringify(error.ids ?? {}));
    if (error.httpStatus === 402) {
      return { status: 402, message: "The AI features are out of credits right now. Please try again later." };
    }
    if (error.httpStatus === 429) {
      return { status: 429, message: "The AI is busy right now. Please wait a moment and try again." };
    }
    return { status: 502, message: "The AI service could not complete this request. Please try again." };
  }
  console.error("unexpected error", error);
  return { status: 500, message: "Something went wrong. Please try again." };
}
