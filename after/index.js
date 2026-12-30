// The ADOT layer loads the SDK before this module and exports traces.
// Use its registered provider through the API. No second provider is needed.
const { trace } = require('@opentelemetry/api');
const { S3, HeadBucketCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
// The layer instruments SDK v3 calls, so the client needs no X-Ray wrapper.
const s3 = new S3({});

exports.handler = async (event) => {
  // Attach a bounded value to the current invocation, even if S3 later fails.
  const span = trace.getActiveSpan();
  span?.setAttribute('scenario', event.fail ? 'missing' : 'available');
  // Ask X-Ray to index this attribute so existing filters can find it.
  span?.setAttribute('aws.xray.annotations', ['scenario']);
  const Bucket = process.env.BUCKET;
  const request = event.fail
    ? new HeadObjectCommand({ Bucket, Key: 'missing.txt' })
    : new HeadBucketCommand({ Bucket });
  await s3.send(request);
  return { ok: true };
};
