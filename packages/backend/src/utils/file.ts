import { v4 as uuidv4 } from "uuid";
import { join } from "path";
import { mkdir, writeFile } from "fs/promises";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || "10485760");

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
];

export interface SavedFileInfo {
  id: string;
  expenseId: string;
  fileType: "evidence" | "qr_code" | "payment_slip";
  fileUrl: string;
  originalFilename: string;
  uploadedBy: string;
  uploadedAt: Date;
}

export async function saveFile(
  file: File,
  expenseId: string,
  fileType: "evidence" | "qr_code" | "payment_slip",
  userId: string
): Promise<SavedFileInfo> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File size exceeds maximum limit of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("File type not allowed. Allowed types: JPG, PNG, HEIC, PDF");
  }

  const fileId = uuidv4();
  const ext = file.name.split(".").pop() || "bin";
  const filename = `${fileId}.${ext}`;

  const uploadPath = join(UPLOAD_DIR, expenseId);
  await mkdir(uploadPath, { recursive: true });

  const filePath = join(uploadPath, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  const fileUrl = `/uploads/${expenseId}/${filename}`;

  return {
    id: fileId,
    expenseId,
    fileType,
    fileUrl,
    originalFilename: file.name,
    uploadedBy: userId,
    uploadedAt: new Date(),
  };
}
