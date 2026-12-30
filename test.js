const test = require('node:test');
const assert = require('node:assert/strict');
process.env.BUCKET = 'local-test';
for (const version of ['before', 'after']) {
  const load = require('node:module').createRequire(require.resolve('./' + version + '/index.js'));
  const { S3 } = load('@aws-sdk/client-s3');
  let command;
  S3.prototype.send = async (input) => {
    command = input;
    if (input.input.Key) throw Error('NotFound');
  };
  const attrs = {};
  if (version === 'before') {
    const xray = load('aws-xray-sdk-core');
    xray.captureAsyncFunc = (name, run) => run({
      addAnnotation(k,v) { attrs[k] = v; },
      close(error) { attrs.closed = error?.message || 'ok'; }
    });
  } else {
    load('@opentelemetry/api').trace.getActiveSpan = () => ({
      setAttribute(k,v) { attrs[k] = v; }
    });
  }
  const { handler } = load('./index');
  for (const fail of [false,true]) test(version + (fail ? ' missing' : ' available'), async () => {
    delete attrs.closed;
    if (fail) await assert.rejects(handler({fail}), /NotFound/);
    else assert.deepEqual(await handler({}), {ok:true});
    if (version === 'before') assert.equal(attrs.closed, fail ? 'NotFound' : 'ok');
    assert.equal(command.constructor.name, fail ? 'HeadObjectCommand' : 'HeadBucketCommand');
    assert.equal(command.input.Bucket, 'local-test');
    assert.equal(attrs.scenario, fail ? 'missing' : 'available');
    if (version === 'after') assert.deepEqual(attrs['aws.xray.annotations'], ['scenario']);
  });
}
