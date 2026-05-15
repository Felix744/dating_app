/**
 * Cloudinary Utility
 * Used for generating optimized image URLs and handling uploads.
 */

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || '';
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || '';

/**
 * Generates an optimized Cloudinary URL for a given public ID.
 * @param publicId The Cloudinary public ID of the image
 * @param options Transformation options (width, height, crop, etc.)
 */
export const getCloudinaryUrl = (
  publicId: string, 
  { width = 800, height = 800, crop = 'fill', quality = 'auto' }: { width?: number, height?: number, crop?: string, quality?: string } = {}
) => {
  if (!publicId) return '';
  if (publicId.startsWith('http')) return publicId; // Fallback for full URLs
  
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/c_${crop},w_${width},h_${height},q_${quality}/${publicId}`;
};

/**
 * Uploads an image file to Cloudinary using an unsigned upload preset.
 * @param fileUri The local URI of the image to upload
 */
export const uploadToCloudinary = async (fileUri: string) => {
  const formData = new FormData();
  
  // Create a file object for the FormData
  const filename = fileUri.split('/').pop();
  const match = /\.(\w+)$/.exec(filename || '');
  const type = match ? `image/${match[1]}` : `image`;

  formData.append('file', { uri: fileUri, name: filename, type } as any);
  formData.append('upload_preset', UPLOAD_PRESET);

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData,
      headers: {
        'content-type': 'multipart/form-data',
      },
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    
    return {
      publicId: data.public_id,
      url: data.secure_url,
    };
  } catch (error) {
    console.error('Cloudinary Upload Error:', error);
    throw error;
  }
};
