import { RedstoneRequest, RedstoneResponse } from '@Types';
import { UtilService } from '@Services';
import { hasStorage, saveFile } from '@Services/UploadService';

export async function upload(req: RedstoneRequest, res: RedstoneResponse) {
  if (!hasStorage) {
    return res.status(503).json({
      message: '暂不支持文件上传。如需开启该功能请联系管理员配置环境变量 UPLOAD_DIR，或 S3_KEY、S3_SECRET 与 S3_BUCKET。',
    });
  }

  const filename = UtilService.generateFilename(req.file);
  const name = await saveFile(filename, req.file.buffer);
  res.status(201).json({
    message: '上传成功',
    name,
  });
}
