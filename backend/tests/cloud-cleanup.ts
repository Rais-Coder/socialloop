import { v2 as cloudinary } from "cloudinary";
import { cloudImageStorage } from "../src/services/cloudImageStorage.js";

export async function removeAndVerifyCloudImage(publicId: string) {
  await cloudImageStorage.remove(publicId);
  let absent = false;
  try {
    await cloudinary.api.resource(publicId);
  } catch (error) {
    const response = error as {
      http_code?: number;
      error?: { http_code?: number };
    };
    absent = (response.http_code ?? response.error?.http_code) === 404;
  }
  if (!absent) throw new Error("Unable to verify diagnostic image deletion");
}
