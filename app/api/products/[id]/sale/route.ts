import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: productId } = await context.params;

  try {
    const body = await req.json();
    const saleAmount = Number(body.amount);
    const saleQty = Math.max(1, Math.floor(Number(body.quantity) || 1));
    const requestedVariantId =
      typeof body.variantId === "string" && body.variantId.trim()
        ? body.variantId.trim()
        : undefined;

    if (!Number.isFinite(saleAmount) || saleAmount < 0) {
      return NextResponse.json(
        { error: "Укажите корректную сумму продажи" },
        { status: 400 },
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        folder: true,
        variants: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (role === "restricted" && !product.folder?.allowedForSecondPassword) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const targetVariant = requestedVariantId
      ? product.variants.find((v) => v.id === requestedVariantId)
      : product.variants.find((v) => v.isIncluded !== false) ||
        product.variants[0];

    if (requestedVariantId && !targetVariant) {
      return NextResponse.json(
        { error: "Variant not found for this product" },
        { status: 404 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const income =
        saleAmount > 0
          ? await tx.income.create({
              data: {
                productId,
                amount: Math.round(saleAmount * 100) / 100,
              },
            })
          : null;

      let updatedVariant = null;
      if (targetVariant) {
        const nextSells = (targetVariant.sellsCount || 0) + saleQty;
        updatedVariant = await tx.variant.update({
          where: { id: targetVariant.id },
          data: { sellsCount: nextSells },
        });
      }

      return { income, updatedVariant };
    });

    return NextResponse.json({
      success: true,
      income: result.income,
      variant: result.updatedVariant,
      quantity: saleQty,
    });
  } catch (error) {
    console.error("POST /api/products/[id]/sale error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 },
    );
  }
}
