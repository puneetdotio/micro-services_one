const ImageKit = require("@imagekit/nodejs").default;
const { toFile } = require("@imagekit/nodejs");

let imageKitClient;

async function uploadProductImage(file) {
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
    if (!privateKey) {
        throw new Error("IMAGEKIT_PRIVATE_KEY is not configured");
    }

    if (!imageKitClient) {
        imageKitClient = new ImageKit({ privateKey });
    }

    const uploaded = await imageKitClient.files.upload({
        file: await toFile(file.buffer, file.originalname),
        fileName: file.originalname,
    });

    return {
        url: uploaded.url,
        thumbnail: uploaded.thumbnailUrl,
        id: uploaded.fileId,
    };
}

module.exports = { uploadProductImage };
