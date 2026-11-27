import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthRole } from "@/lib/auth";

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await req.json();

  if (role === "restricted") {
    const product = await prisma.product.findUnique({
      where: { id: data.productId },
      include: { folder: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (!product.folder?.allowedForSecondPassword) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
  }

  const variant = await prisma.variant.create({
    data: {
      productId: data.productId,
      priceCNY: Number(data.priceCNY) || 0,
      priceInUA: data.priceInUA ?? null,
      netPrice: data.netPrice ?? null,
      weight: data.weight ?? null,
      pddSearchQuery: data.pddSearchQuery || null,
      sellsCount: data.sellsCount ?? null,
      purchasedCount: data.purchasedCount ?? 0,
      shippingUA: data.shippingUA ?? null,
      managementUAH: data.managementUAH ?? null,
      rateCNY: data.rateCNY ?? null,
      rateUSD: data.rateUSD ?? null,
      shippingType: data.shippingType || null,
      customShippingRate: data.customShippingRate ?? null,
      commissionFlat: data.commissionFlat ?? null,
      isIncluded: data.isIncluded ?? true,
    },
  });
  return NextResponse.json(variant);
}

export async function PATCH(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await req.json();
  const { id, ...rest } = data;

  if (role === "restricted") {
    const existing = await prisma.variant.findUnique({
      where: { id },
      include: { product: { include: { folder: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }
    if (!existing.product.folder?.allowedForSecondPassword) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
  }

  const variant = await prisma.variant.update({
    where: { id },
    data: {
      priceCNY: rest.priceCNY !== undefined ? Number(rest.priceCNY) : undefined,
      priceInUA: rest.priceInUA !== undefined ? rest.priceInUA : undefined,
      netPrice: rest.netPrice !== undefined ? rest.netPrice : undefined,
      weight: rest.weight !== undefined ? rest.weight : undefined,
      pddSearchQuery: rest.pddSearchQuery !== undefined ? rest.pddSearchQuery : undefined,
      sellsCount: rest.sellsCount !== undefined ? rest.sellsCount : undefined,
      purchasedCount: rest.purchasedCount !== undefined ? rest.purchasedCount : undefined,
      shippingUA: rest.shippingUA !== undefined ? rest.shippingUA : undefined,
      managementUAH: rest.managementUAH !== undefined ? rest.managementUAH : undefined,
      rateCNY: rest.rateCNY !== undefined ? rest.rateCNY : undefined,
      rateUSD: rest.rateUSD !== undefined ? rest.rateUSD : undefined,
      shippingType: rest.shippingType !== undefined ? rest.shippingType : undefined,
      customShippingRate: rest.customShippingRate !== undefined ? rest.customShippingRate : undefined,
      commissionFlat: rest.commissionFlat !== undefined ? rest.commissionFlat : undefined,
      isIncluded: rest.isIncluded !== undefined ? rest.isIncluded : undefined,
    },
  });
  return NextResponse.json(variant);
}

export async function DELETE(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await req.json();

  if (role === "restricted") {
    const existing = await prisma.variant.findUnique({
      where: { id },
      include: { product: { include: { folder: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }
    if (!existing.product.folder?.allowedForSecondPassword) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
  }

  await prisma.variant.delete({ where: { id } });
  return NextResponse.json({ message: "Variant deleted" });
}
