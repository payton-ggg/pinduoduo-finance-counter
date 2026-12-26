import { NextResponse } from "next/server";
import { getAuthRole } from "@/lib/auth";
import { AiBatchError, analyzeBatchScreenshots } from "@/lib/ai-batch";

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const result = await analyzeBatchScreenshots({
      images: Array.isArray(body.images) ? body.images : [],
      instructions: String(body.instructions || ""),
      shippingChoice: String(body.shippingChoice || "auto"),
      weightBufferGrams: Number(body.weightBufferGrams ?? 100),
    });

    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof AiBatchError) {
      return NextResponse.json(
        {
          error: err.message,
          details: err.details,
          code: err.code,
        },
        { status: err.status },
      );
    }
    console.error("Batch AI analyze error:", err);
    return NextResponse.json(
      { error: err?.message || "Внутренняя ошибка при анализе скриншотов" },
      { status: 500 },
    );
  }
}
