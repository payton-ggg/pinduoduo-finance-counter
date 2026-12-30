import { v2 as cloudinary } from "cloudinary";
import { NextResponse } from "next/server";
import { getAuthRole, getAuthSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const session = await getAuthSession();

  try {
    const cloudName = session?.workspace
      ? session.workspace.cloudinaryCloudName
      : process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = session?.workspace
      ? session.workspace.cloudinaryApiKey
      : process.env.CLOUDINARY_API_KEY;
    const apiSecret = session?.workspace
      ? session.workspace.cloudinaryApiSecret
      : process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Cloudinary credentials not configured" },
        { status: 500 },
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadResult = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: "products",
            cloud_name: cloudName,
            api_key: apiKey,
            api_secret: apiSecret,
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          },
        )
        .end(buffer);
    });

    return NextResponse.json(uploadResult);
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: error?.message || "File upload failed" },
      { status: 500 },
    );
  }
}
