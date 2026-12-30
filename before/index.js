const AWSXRay = require('aws-xray-sdk-core');
const { S3, HeadBucketCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const s3 = AWSXRay.captureAWSv3Client(new S3({}));

// Lambda owns the parent segment. Write annotations on a subsegment.
exports.handler = async (event) => AWSXRay.captureAsyncFunc('checkS3', async (sub) => {
  try {
    sub.addAnnotation('scenario', event.fail ? 'missing' : 'available');
    const Bucket = process.env.BUCKET;
    const request = event.fail
      ? new HeadObjectCommand({ Bucket, Key: 'missing.txt' })
      : new HeadBucketCommand({ Bucket });
    await s3.send(request);
    sub.close();
    return { ok: true };
  } catch (error) {
    sub.close(error);
    throw error;
  }
});
