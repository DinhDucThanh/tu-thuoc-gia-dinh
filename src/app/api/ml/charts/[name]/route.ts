import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params;
  if (!/^[a-z0-9_]+\.png$/.test(name)) {
    return NextResponse.json({ error: "Tên biểu đồ không hợp lệ." }, { status: 400 });
  }

  try {
    const chartPath = path.resolve(process.cwd(), "ml_service", "charts", name);
    const bytes = await fs.readFile(chartPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Không tìm thấy tệp biểu đồ." }, { status: 404 });
  }
}
