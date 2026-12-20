import { v2 as cloudinary } from "cloudinary";

export const cloudImageStorage = {
  async save(buffer: Buffer, publicId?: string) {
    const result = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: "socialloop",
            resource_type: "image",
            ...(publicId ? { public_id: publicId, overwrite: false } : {}),
          },
          (error, data) =>
            error || !data
              ? reject(error ?? new Error("Upload failed"))
              : resolve(data),
        )
        .end(buffer);
    });
    return { imageUrl: result.secure_url, imagePublicId: result.public_id };
  },
  async remove(publicId: string) {
    await cloudinary.uploader.destroy(publicId, { invalidate: true });
  },
};
