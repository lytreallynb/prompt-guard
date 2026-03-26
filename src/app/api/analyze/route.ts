import { NextRequest, NextResponse } from "next/server";
import { analyzePrompt } from "../../../lib/classifier";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { input } = body;

    if (typeof input !== "string") {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: "Request body must include an 'input' string field." },
        { status: 400 }
      );
    }

    if (input.length > 10000) {
      return NextResponse.json(
        { error: "INPUT_TOO_LONG", message: "Input must be 10,000 characters or fewer." },
        { status: 400 }
      );
    }

    const result = await analyzePrompt(input);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: "ANALYSIS_FAILED", message: "An error occurred during analysis." },
      { status: 500 }
    );
  }
}
